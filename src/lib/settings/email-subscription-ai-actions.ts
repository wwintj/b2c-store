"use server";

import { randomUUID } from "crypto";
import type { Locale } from "@/i18n/routing";
import { routing } from "@/i18n/routing";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { generateDeepSeekEmailSubscriptionLocalization } from "@/lib/ai/deepseek-email-subscription-localization";
import { createProductLocalizationTrace } from "@/lib/ai/product-localization-diagnostics";
import {
  asProductLocalizationError,
  normalizeProductLocalizationRequestId,
  ProductLocalizationError,
  type ProductLocalizationErrorCode
} from "@/lib/ai/product-localization-result";
import {
  emailSubscriptionCopyGroups,
  emailSubscriptionFields,
  requiredEmailSubscriptionFields,
  type EmailSubscriptionApplyMode,
  type EmailSubscriptionCopyGroup,
  type EmailSubscriptionLocalizationDraft
} from "@/lib/email-subscription-localization";
import {
  AiLocalizationSettingsError,
  getAiLocalizationSettingsStrict
} from "@/lib/settings/ai-localization-settings";

export type EmailSubscriptionLocalizationResult =
  | { ok: true; requestId: string; draft: EmailSubscriptionLocalizationDraft }
  | { ok: false; requestId: string; code: ProductLocalizationErrorCode; error: string };

function inputError(message: string): never {
  throw new ProductLocalizationError({ code: "SERVER_ACTION_FAILED", message, stage: "input" });
}

function readGroup(value: FormDataEntryValue | null): EmailSubscriptionCopyGroup {
  const group = String(value ?? "");
  if (!emailSubscriptionCopyGroups.includes(group as EmailSubscriptionCopyGroup)) inputError("请选择有效的文案区域。");
  return group as EmailSubscriptionCopyGroup;
}

function readLocale(value: unknown): Locale | null {
  return typeof value === "string" && routing.locales.includes(value as Locale) ? value as Locale : null;
}

function readTargets(value: FormDataEntryValue | null, sourceLocale: Locale) {
  let raw: unknown;
  try {
    raw = JSON.parse(String(value ?? "[]"));
  } catch {
    inputError("请选择有效的目标语言。");
  }
  if (!Array.isArray(raw)) inputError("请选择有效的目标语言。");
  const targets = Array.from(new Set(raw.map(readLocale).filter((locale): locale is Locale => Boolean(locale))));
  if (!targets.length) inputError("请选择至少一种目标语言。");
  if (targets.some((locale) => locale === sourceLocale) || targets.length !== raw.length) inputError("目标语言不能包含源语言或重复项。");
  return targets;
}

function readSource(value: FormDataEntryValue | null, group: EmailSubscriptionCopyGroup) {
  let raw: unknown;
  try {
    raw = JSON.parse(String(value ?? "{}"));
  } catch {
    inputError("源语言文案格式无效。");
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) inputError("源语言文案格式无效。");
  const record = raw as Record<string, unknown>;
  const fields = emailSubscriptionFields(group);
  const source = Object.fromEntries(fields.map((field) => [field, typeof record[field] === "string" ? record[field].trim() : ""]));
  if (requiredEmailSubscriptionFields(group).some((field) => !source[field])) {
    inputError("源语言文案不完整，请先填写必要字段。");
  }
  return source;
}

function settingsFailure(error: AiLocalizationSettingsError) {
  if (error.reason === "API_KEY_DECRYPT_FAILED") {
    return new ProductLocalizationError({ code: "API_KEY_DECRYPT_FAILED", message: "DeepSeek API Key 无法读取，请重新保存 API Key。", stage: "settings" });
  }
  return new ProductLocalizationError({
    code: "INVALID_SETTINGS",
    message: error.reason === "SETTINGS_READ_FAILED" ? "AI 设置读取失败，请稍后重试。" : "AI 设置格式无效，请重新保存 AI 多语言设置。",
    stage: "settings"
  });
}

export async function generateEmailSubscriptionLocalizationDraft(formData: FormData): Promise<EmailSubscriptionLocalizationResult> {
  const requestId = normalizeProductLocalizationRequestId(formData.get("clientRequestId")) ?? randomUUID();
  const trace = createProductLocalizationTrace(requestId);
  trace.stage("start", { operation: "email_subscription_copy" });

  try {
    await requireSuperAdmin("/admin/marketing/email-subscription");
    const group = readGroup(formData.get("group"));
    const sourceLocale = readLocale(formData.get("sourceLocale"));
    if (!sourceLocale) inputError("请选择有效的源语言。");
    const targetLocales = readTargets(formData.get("targetLocales"), sourceLocale);
    const source = readSource(formData.get("source"), group);
    const applyMode: EmailSubscriptionApplyMode = formData.get("applyMode") === "overwrite" ? "overwrite" : "fill-empty";

    let settings;
    try {
      settings = await getAiLocalizationSettingsStrict();
    } catch (error) {
      if (error instanceof AiLocalizationSettingsError) throw settingsFailure(error);
      throw error;
    }

    const draft = await generateDeepSeekEmailSubscriptionLocalization(settings, { group, sourceLocale, targetLocales, source }, { trace });
    await writeAuditLog({
      action: "generate_email_subscription_localization_draft",
      entityType: "settings",
      entityId: "email_subscription_settings",
      metadata: { group, sourceLocale, targetLocales, targetCount: targetLocales.length, applyMode, requestId, model: settings.deepseek.model, success: true }
    });
    trace.stage("response:ready", { ok: true, operation: "email_subscription_copy" });
    return { ok: true, requestId, draft };
  } catch (error) {
    const failure = asProductLocalizationError(error);
    trace.error(`${failure.stage}:error`, failure, { operation: "email_subscription_copy" });
    trace.stage("response:ready", { ok: false, errorCode: failure.code, operation: "email_subscription_copy" });
    return { ok: false, requestId, code: failure.code, error: failure.message };
  }
}
