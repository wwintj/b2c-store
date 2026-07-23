"use server";

import { randomUUID } from "crypto";
import { routing, type Locale } from "@/i18n/routing";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { generateDeepSeekHomepageContentDraft, type HomepageContentAiDraft } from "@/lib/ai/deepseek-homepage-content";
import { createProductLocalizationTrace } from "@/lib/ai/product-localization-diagnostics";
import {
  asProductLocalizationError,
  normalizeProductLocalizationRequestId,
  ProductLocalizationError,
  type ProductLocalizationErrorCode
} from "@/lib/ai/product-localization-result";
import { checkSuperAdminAccess } from "@/lib/auth/guards";
import {
  homepageContentFieldLimits,
  homepageContentFields,
  type HomepageContentLocale
} from "@/lib/homepage-content";
import { getSeoSettings } from "@/lib/seo/seo-settings";
import {
  AiLocalizationSettingsError,
  getAiLocalizationSettingsStrict
} from "@/lib/settings/ai-localization-settings";
import { getHomepageContentSettings } from "@/lib/settings/homepage-content-settings";
import { getSiteLanguageSettings } from "@/lib/settings/site-language-settings";
import { getSiteSettings } from "@/lib/settings/site-settings";

export type HomepageContentAiGenerationResult =
  | {
      ok: true;
      requestId: string;
      mode: "all_locales" | "single_locale";
      draft: HomepageContentAiDraft;
    }
  | {
      ok: false;
      requestId: string;
      code: ProductLocalizationErrorCode;
      error: string;
    };

function inputError(message: string): never {
  throw new ProductLocalizationError({
    code: "SERVER_ACTION_FAILED",
    message,
    stage: "input"
  });
}

function readLocale(value: FormDataEntryValue | null) {
  const locale = String(value ?? "").trim();
  return routing.locales.includes(locale as Locale) ? locale as Locale : null;
}

function readCurrentLocales(value: FormDataEntryValue | null) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(String(value ?? "{}"));
  } catch {
    inputError("当前首页内容格式无效。");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    inputError("当前首页内容格式无效。");
  }
  const record = parsed as Record<string, unknown>;
  return Object.fromEntries(
    routing.locales.map((locale) => {
      const localeValue = record[locale];
      if (!localeValue || typeof localeValue !== "object" || Array.isArray(localeValue)) {
        inputError(`当前 ${locale} 首页内容格式无效。`);
      }
      const fields = localeValue as Record<string, unknown>;
      const content = {} as HomepageContentLocale;
      for (const field of homepageContentFields) {
        if (typeof fields[field] !== "string") {
          inputError(`当前 ${locale} 首页内容的 ${field} 字段格式无效。`);
        }
        content[field] = Array.from((fields[field] as string).trim())
          .slice(0, homepageContentFieldLimits[field])
          .join("")
          .trim();
      }
      return [locale, content];
    })
  ) as Record<Locale, HomepageContentLocale>;
}

function settingsFailure(error: AiLocalizationSettingsError) {
  if (error.reason === "API_KEY_DECRYPT_FAILED") {
    return new ProductLocalizationError({
      code: "API_KEY_DECRYPT_FAILED",
      message: "DeepSeek API Key 无法解密，请到 AI 内容生成设置中重新保存。",
      stage: "settings"
    });
  }
  return new ProductLocalizationError({
    code: "INVALID_SETTINGS",
    message: error.reason === "SETTINGS_READ_FAILED"
      ? "AI 设置读取失败，请稍后重试。"
      : "AI Provider 设置无效，请到 AI 内容生成设置中检查。",
    stage: "settings"
  });
}

export async function generateHomepageContentDraft(
  formData: FormData
): Promise<HomepageContentAiGenerationResult> {
  const requestId = normalizeProductLocalizationRequestId(formData.get("clientRequestId")) ?? randomUUID();
  const trace = createProductLocalizationTrace(requestId);
  let auditSummary: {
    mode?: string;
    sourceLocale?: Locale;
    targetLocales?: Locale[];
    model?: string;
  } = {};

  try {
    const access = await checkSuperAdminAccess();
    if (!access.ok) {
      return {
        ok: false,
        requestId,
        code: access.reason === "AUTH_REQUIRED" || access.reason === "SESSION_EXPIRED" ? "AUTH_REQUIRED" : "FORBIDDEN",
        error: access.reason === "FORBIDDEN"
          ? "当前账号没有首页内容 AI 生成权限。"
          : "登录状态已失效，请重新登录。"
      };
    }

    const mode = formData.get("mode") === "single_locale" ? "single_locale" : "all_locales";
    const sourceLocale = readLocale(formData.get("sourceLocale"));
    if (!sourceLocale) inputError("请选择有效的源语言。");
    const targetLocaleInput = mode === "single_locale" ? readLocale(formData.get("targetLocale")) : undefined;
    if (mode === "single_locale" && !targetLocaleInput) inputError("请选择需要优化的语言。");
    const targetLocale = mode === "single_locale" ? targetLocaleInput! : undefined;
    const additionalInstructions = String(formData.get("additionalInstructions") ?? "").trim();
    if (Array.from(additionalInstructions).length > 2000) {
      inputError("补充要求最多 2000 个字符。");
    }
    const currentLocales = readCurrentLocales(formData.get("currentLocales"));

    let aiSettings;
    try {
      aiSettings = await getAiLocalizationSettingsStrict();
    } catch (error) {
      if (error instanceof AiLocalizationSettingsError) throw settingsFailure(error);
      throw error;
    }

    const [seoSettings, siteSettings, storedSettings, languageSettings] = await Promise.all([
      getSeoSettings(),
      getSiteSettings(),
      getHomepageContentSettings(),
      getSiteLanguageSettings()
    ]);
    const targetLocales = mode === "all_locales" ? [...routing.locales] : [targetLocale!];
    auditSummary = {
      mode,
      sourceLocale,
      targetLocales,
      model: aiSettings.deepseek.model
    };
    trace.stage("start", { operation: "homepage_content", mode, sourceLocale });

    const draft = await generateDeepSeekHomepageContentDraft(
      aiSettings,
      {
        siteName: siteSettings.frontendSiteName,
        defaultSeoTitle: seoSettings.defaultTitle,
        defaultSeoDescription: seoSettings.defaultDescription,
        homepageSeo: seoSettings.home.locales,
        currentLocales,
        storedSettings,
        enabledLocales: languageSettings.enabledLocales,
        sourceLocale,
        additionalInstructions
      },
      mode,
      targetLocale,
      { trace }
    );

    await writeAuditLog({
      action: "generate_homepage_content_draft",
      entityType: "content_settings",
      entityId: "homepage",
      entityLabel: "首页内容 AI 草稿",
      metadata: {
        ...auditSummary,
        requestId,
        success: true
      }
    });
    trace.stage("response:ready", { ok: true, operation: "homepage_content" });
    return { ok: true, requestId, mode, draft };
  } catch (error) {
    const failure = asProductLocalizationError(error);
    trace.error(`${failure.stage}:error`, failure, { operation: "homepage_content" });
    await writeAuditLog({
      action: "generate_homepage_content_draft",
      entityType: "content_settings",
      entityId: "homepage",
      entityLabel: "首页内容 AI 草稿",
      metadata: {
        ...auditSummary,
        requestId,
        success: false,
        errorCode: failure.code
      }
    });
    return {
      ok: false,
      requestId,
      code: failure.code,
      error: failure.message
    };
  }
}
