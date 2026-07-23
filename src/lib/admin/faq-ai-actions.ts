"use server";

import { randomUUID } from "crypto";
import { routing, type Locale } from "@/i18n/routing";
import { writeAuditLog } from "@/lib/admin/audit-log";
import {
  generateDeepSeekFaqCategoryDraft,
  generateDeepSeekFaqDraft,
  type FaqAiDraft,
  type FaqCategoryAiDraft
} from "@/lib/ai/deepseek-faq-localization";
import { createProductLocalizationTrace } from "@/lib/ai/product-localization-diagnostics";
import {
  asProductLocalizationError,
  normalizeProductLocalizationRequestId,
  ProductLocalizationError,
  type ProductLocalizationErrorCode
} from "@/lib/ai/product-localization-result";
import { checkSuperAdminAccess } from "@/lib/auth/guards";
import {
  faqFieldLimits,
  type FaqCategoryLocaleValue,
  type FaqItemLocaleValue
} from "@/lib/faq-localization";
import {
  AiLocalizationSettingsError,
  getAiLocalizationSettingsStrict
} from "@/lib/settings/ai-localization-settings";
import { getSiteLanguageSettings } from "@/lib/settings/site-language-settings";
import { getSiteSettings } from "@/lib/settings/site-settings";

type AiResult<T> =
  | { ok: true; requestId: string; draft: T }
  | { ok: false; requestId: string; code: ProductLocalizationErrorCode; error: string };

function inputError(message: string): never {
  throw new ProductLocalizationError({ code: "SERVER_ACTION_FAILED", message, stage: "input" });
}

function locale(value: FormDataEntryValue | null) {
  const candidate = String(value ?? "").trim();
  return routing.locales.includes(candidate as Locale) ? candidate as Locale : null;
}

function parseLocales<T extends Record<string, string>>(
  value: FormDataEntryValue | null,
  fields: readonly (keyof T)[]
) {
  const serialized = String(value ?? "{}");
  if (serialized.length > 100_000) inputError("当前多语言内容超过允许大小。");
  let parsed: unknown;
  try {
    parsed = JSON.parse(serialized);
  } catch {
    inputError("当前多语言内容格式无效。");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) inputError("当前多语言内容格式无效。");
  const record = parsed as Record<string, unknown>;
  return Object.fromEntries(routing.locales.map((localeCode) => {
    const raw = record[localeCode];
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) inputError(`${localeCode} 内容格式无效。`);
    const rawRecord = raw as Record<string, unknown>;
    const result = {} as T;
    for (const field of fields) {
      if (typeof rawRecord[field as string] !== "string") inputError(`${localeCode} 的 ${String(field)} 字段格式无效。`);
      result[field] = String(rawRecord[field as string]).trim() as T[keyof T];
    }
    return [localeCode, result];
  })) as Record<Locale, T>;
}

function parseLegacy<T extends Record<string, string>>(
  value: FormDataEntryValue | null,
  fields: readonly (keyof T)[],
  limits: Partial<Record<keyof T, number>>
) {
  const serialized = String(value ?? "{}");
  if (serialized.length > 20_000) inputError("Legacy 内容超过允许大小。");
  let parsed: unknown;
  try {
    parsed = JSON.parse(serialized);
  } catch {
    inputError("Legacy 内容格式无效。");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) inputError("Legacy 内容格式无效。");
  const record = parsed as Record<string, unknown>;
  const result = {} as T;
  for (const field of fields) {
    const fieldValue = record[field as string];
    if (typeof fieldValue !== "string") inputError(`Legacy ${String(field)} 字段格式无效。`);
    const max = limits[field];
    if (max && Array.from(fieldValue).length > max) inputError(`Legacy ${String(field)} 字段超过允许长度。`);
    result[field] = fieldValue.trim() as T[keyof T];
  }
  return result;
}

function parseCategoryNames(value: FormDataEntryValue | null) {
  const serialized = String(value ?? "{}");
  if (serialized.length > 5000) inputError("分类名称上下文超过允许大小。");
  let parsed: unknown;
  try {
    parsed = JSON.parse(serialized);
  } catch {
    inputError("分类名称上下文格式无效。");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) inputError("分类名称上下文格式无效。");
  const record = parsed as Record<string, unknown>;
  return Object.fromEntries(routing.locales.map((localeCode) => {
    const valueForLocale = record[localeCode];
    if (valueForLocale !== undefined && typeof valueForLocale !== "string") {
      inputError(`${localeCode} 分类名称上下文格式无效。`);
    }
    const name = String(valueForLocale ?? "").trim();
    if (Array.from(name).length > faqFieldLimits.categoryName) {
      inputError(`${localeCode} 分类名称上下文超过允许长度。`);
    }
    return [localeCode, name];
  })) as Record<Locale, string>;
}

function settingsError(error: AiLocalizationSettingsError) {
  return new ProductLocalizationError({
    code: error.reason === "API_KEY_DECRYPT_FAILED" ? "API_KEY_DECRYPT_FAILED" : "INVALID_SETTINGS",
    message: error.reason === "API_KEY_DECRYPT_FAILED"
      ? "DeepSeek API Key 无法解密，请到 AI 内容生成设置中重新保存。"
      : "AI Provider 设置读取失败或无效，请到 AI 内容生成设置中检查。",
    stage: "settings"
  });
}

async function authFailure<T>(requestId: string): Promise<AiResult<T> | null> {
  const access = await checkSuperAdminAccess();
  if (access.ok) return null;
  return {
    ok: false,
    requestId,
    code: access.reason === "FORBIDDEN" ? "FORBIDDEN" : "AUTH_REQUIRED",
    error: access.reason === "FORBIDDEN" ? "当前账号没有 FAQ AI 生成权限。" : "登录状态已失效，请重新登录。"
  };
}

export async function generateFaqLocalizationDraft(formData: FormData): Promise<AiResult<FaqAiDraft>> {
  const requestId = normalizeProductLocalizationRequestId(formData.get("clientRequestId")) ?? randomUUID();
  const denied = await authFailure<FaqAiDraft>(requestId);
  if (denied) return denied;
  const trace = createProductLocalizationTrace(requestId);
  let summary: Record<string, unknown> = {};
  try {
    const requestedMode = String(formData.get("mode") ?? "");
    const mode = requestedMode === "optimize_current" || requestedMode === "single_locale"
      ? "optimize_current"
      : "all_locales";
    const targetLocale = mode === "optimize_current" ? locale(formData.get("targetLocale")) : undefined;
    const selectedSourceLocale = locale(formData.get("sourceLocale"));
    const sourceLocale = mode === "optimize_current" ? targetLocale : selectedSourceLocale;
    if (!sourceLocale) inputError(mode === "optimize_current" ? "请选择当前编辑语言。" : "请选择有效的源语言。");
    const additionalInstructions = String(formData.get("additionalInstructions") ?? "").trim();
    if (Array.from(additionalInstructions).length > faqFieldLimits.aiInstructions) inputError("补充要求最多 2000 个字符。");
    const currentLocales = parseLocales<FaqItemLocaleValue>(formData.get("currentLocales"), ["question", "answer"]);
    for (const localeCode of routing.locales) {
      if (Array.from(currentLocales[localeCode].question).length > faqFieldLimits.question) {
        inputError(`${localeCode} 问题超过 ${faqFieldLimits.question} 个字符。`);
      }
      if (Array.from(currentLocales[localeCode].answer).length > faqFieldLimits.answer) {
        inputError(`${localeCode} 答案超过 ${faqFieldLimits.answer} 个字符。`);
      }
    }
    if (mode === "optimize_current") {
      if (!currentLocales[sourceLocale].question.trim() || !currentLocales[sourceLocale].answer.trim()) {
        inputError("请先填写当前语言的问题和答案，再执行优化。");
      }
    }
    const legacy = parseLegacy<FaqItemLocaleValue>(
      formData.get("legacy"),
      ["question", "answer"],
      { question: faqFieldLimits.question, answer: faqFieldLimits.answer }
    );
    const categoryNames = parseCategoryNames(formData.get("categoryNames"));
    let settings;
    try {
      settings = await getAiLocalizationSettingsStrict();
    } catch (error) {
      if (error instanceof AiLocalizationSettingsError) throw settingsError(error);
      throw error;
    }
    if (!settings.deepseek.enabled || !settings.deepseek.apiKey) {
      inputError("请先在 AI 内容生成设置中启用 DeepSeek 并保存 API Key。");
    }
    const [site, languages] = await Promise.all([getSiteSettings(), getSiteLanguageSettings()]);
    const targetLocales = mode === "all_locales" ? [...routing.locales] : [targetLocale!];
    summary = { mode, sourceLocale, targetLocale: targetLocale ?? null, targetLocales, model: settings.deepseek.model };
    trace.stage("start", { operation: "faq_localization", mode, sourceLocale });
    const draft = await generateDeepSeekFaqDraft({
      settings,
      mode,
      sourceLocale,
      targetLocale: targetLocale || undefined,
      currentLocales,
      legacy,
      categoryNames,
      additionalInstructions,
      siteName: site.frontendSiteName,
      defaultLocale: languages.defaultLocale,
      enabledLocales: languages.enabledLocales,
      options: { trace }
    });
    summary = {
      ...summary,
      changed: draft.changed ?? null,
      changedFields: draft.changedFields ?? [],
      changeSummaryCount: draft.changeSummary?.length ?? 0
    };
    await writeAuditLog({
      action: "generate_faq_localization_draft",
      entityType: "faq_item",
      entityLabel: "FAQ AI 多语言草稿",
      metadata: { ...summary, requestId, success: true }
    });
    return { ok: true, requestId, draft };
  } catch (error) {
    const failure = asProductLocalizationError(error);
    trace.error(`${failure.stage}:error`, failure, { operation: "faq_localization" });
    await writeAuditLog({
      action: "generate_faq_localization_draft",
      entityType: "faq_item",
      entityLabel: "FAQ AI 多语言草稿",
      metadata: { ...summary, requestId, success: false, errorCode: failure.code }
    });
    return { ok: false, requestId, code: failure.code, error: failure.message };
  }
}

export async function generateFaqCategoryLocalizationDraft(
  formData: FormData
): Promise<AiResult<FaqCategoryAiDraft>> {
  const requestId = normalizeProductLocalizationRequestId(formData.get("clientRequestId")) ?? randomUUID();
  const denied = await authFailure<FaqCategoryAiDraft>(requestId);
  if (denied) return denied;
  const trace = createProductLocalizationTrace(requestId);
  let summary: Record<string, unknown> = {};
  try {
    const requestedMode = String(formData.get("mode") ?? "");
    const mode = requestedMode === "optimize_current" || requestedMode === "single_locale"
      ? "optimize_current"
      : "all_locales";
    const targetLocale = mode === "optimize_current" ? locale(formData.get("targetLocale")) : undefined;
    const selectedSourceLocale = locale(formData.get("sourceLocale"));
    const sourceLocale = mode === "optimize_current" ? targetLocale : selectedSourceLocale;
    if (!sourceLocale) inputError(mode === "optimize_current" ? "请选择当前编辑语言。" : "请选择有效的源语言。");
    const additionalInstructions = String(formData.get("additionalInstructions") ?? "").trim();
    if (Array.from(additionalInstructions).length > faqFieldLimits.aiInstructions) inputError("补充要求最多 2000 个字符。");
    const currentLocales = parseLocales<FaqCategoryLocaleValue>(formData.get("currentLocales"), ["name", "description"]);
    for (const localeCode of routing.locales) {
      if (Array.from(currentLocales[localeCode].name).length > faqFieldLimits.categoryName) {
        inputError(`${localeCode} 分类名称超过 ${faqFieldLimits.categoryName} 个字符。`);
      }
      if (Array.from(currentLocales[localeCode].description).length > faqFieldLimits.categoryDescription) {
        inputError(`${localeCode} 分类描述超过 ${faqFieldLimits.categoryDescription} 个字符。`);
      }
    }
    if (mode === "optimize_current" && !currentLocales[sourceLocale].name.trim()) {
      inputError("请先填写当前语言的分类名称，再执行优化。");
    }
    const legacy = parseLegacy<FaqCategoryLocaleValue>(
      formData.get("legacy"),
      ["name", "description"],
      { name: faqFieldLimits.categoryName, description: faqFieldLimits.categoryDescription }
    );
    let settings;
    try {
      settings = await getAiLocalizationSettingsStrict();
    } catch (error) {
      if (error instanceof AiLocalizationSettingsError) throw settingsError(error);
      throw error;
    }
    if (!settings.deepseek.enabled || !settings.deepseek.apiKey) {
      inputError("请先在 AI 内容生成设置中启用 DeepSeek 并保存 API Key。");
    }
    const site = await getSiteSettings();
    const targetLocales = mode === "all_locales" ? [...routing.locales] : [targetLocale!];
    summary = { mode, sourceLocale, targetLocale: targetLocale ?? null, targetLocales, model: settings.deepseek.model };
    trace.stage("start", { operation: "faq_category_localization", mode, sourceLocale });
    const draft = await generateDeepSeekFaqCategoryDraft({
      settings,
      mode,
      sourceLocale,
      targetLocale: targetLocale || undefined,
      currentLocales,
      legacy,
      additionalInstructions,
      siteName: site.frontendSiteName,
      options: { trace }
    });
    summary = {
      ...summary,
      changed: draft.changed ?? null,
      changedFields: draft.changedFields ?? [],
      changeSummaryCount: draft.changeSummary?.length ?? 0
    };
    await writeAuditLog({
      action: "generate_faq_category_localization_draft",
      entityType: "faq_category",
      entityLabel: "FAQ 分类 AI 多语言草稿",
      metadata: { ...summary, requestId, success: true }
    });
    return { ok: true, requestId, draft };
  } catch (error) {
    const failure = asProductLocalizationError(error);
    trace.error(`${failure.stage}:error`, failure, { operation: "faq_category_localization" });
    await writeAuditLog({
      action: "generate_faq_category_localization_draft",
      entityType: "faq_category",
      entityLabel: "FAQ 分类 AI 多语言草稿",
      metadata: { ...summary, requestId, success: false, errorCode: failure.code }
    });
    return { ok: false, requestId, code: failure.code, error: failure.message };
  }
}
