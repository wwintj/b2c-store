"use server";

import { randomUUID } from "crypto";
import { routing, type Locale } from "@/i18n/routing";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { generateDeepSeekHomepageSeoDraft } from "@/lib/ai/deepseek-homepage-seo";
import { createProductLocalizationTrace } from "@/lib/ai/product-localization-diagnostics";
import {
  asProductLocalizationError,
  normalizeProductLocalizationRequestId,
  ProductLocalizationError,
  type ProductLocalizationErrorCode
} from "@/lib/ai/product-localization-result";
import { checkSuperAdminAccess } from "@/lib/auth/guards";
import { createEmptyHomepageContentLocale } from "@/lib/homepage-content";
import {
  homepageSeoAiFieldLimits,
  homepageSeoAiFields,
  type HomepageSeoAiDraft,
  type HomepageSeoAiLocaleDraft
} from "@/lib/seo/homepage-seo-ai";
import { getSeoSettings } from "@/lib/seo/seo-settings";
import {
  AiLocalizationSettingsError,
  getAiLocalizationSettingsStrict
} from "@/lib/settings/ai-localization-settings";
import { getSiteLanguageSettings } from "@/lib/settings/site-language-settings";
import { getSiteSettings } from "@/lib/settings/site-settings";
import {
  getHomepageContentSettings,
  resolveHomepageContentLocale
} from "@/lib/settings/homepage-content-settings";

export type HomepageSeoAiGenerationResult =
  | {
      ok: true;
      requestId: string;
      mode: "all_locales" | "single_locale";
      draft: HomepageSeoAiDraft;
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

function limitText(value: string, maxLength: number) {
  return Array.from(value.trim()).slice(0, maxLength).join("").trim();
}

function readCurrentLocales(value: FormDataEntryValue | null) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(String(value ?? "{}"));
  } catch {
    inputError("当前首页 SEO 表单内容格式无效。");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    inputError("当前首页 SEO 表单内容格式无效。");
  }
  const record = parsed as Record<string, unknown>;
  return Object.fromEntries(
    routing.locales.map((locale) => {
      const localeValue = record[locale];
      if (!localeValue || typeof localeValue !== "object" || Array.isArray(localeValue)) {
        inputError(`当前 ${locale} 首页 SEO 内容格式无效。`);
      }
      const fields = localeValue as Record<string, unknown>;
      return [
        locale,
        Object.fromEntries(
          homepageSeoAiFields.map((field) => {
            if (typeof fields[field] !== "string") {
              inputError(`当前 ${locale} 首页 SEO 的 ${field} 字段格式无效。`);
            }
            return [field, limitText(fields[field] as string, homepageSeoAiFieldLimits[field])];
          })
        ) as HomepageSeoAiLocaleDraft
      ];
    })
  ) as Record<Locale, HomepageSeoAiLocaleDraft>;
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

export async function generateHomepageSeoDraft(formData: FormData): Promise<HomepageSeoAiGenerationResult> {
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
        error: access.reason === "FORBIDDEN" ? "当前账号没有首页 SEO AI 生成权限。" : "登录状态已失效，请重新登录。"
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

    const [seoSettings, siteSettings, homepageContentSettings, languageSettings] = await Promise.all([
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
    trace.stage("start", { operation: "homepage_seo", mode, sourceLocale });

    const draft = await generateDeepSeekHomepageSeoDraft(
      aiSettings,
      {
        siteName: siteSettings.frontendSiteName,
        defaultTitle: seoSettings.defaultTitle,
        defaultDescription: seoSettings.defaultDescription,
        currentLocales,
        legacyHomepageSeo: siteSettings.homeSeoSettings,
        homeContent: resolveHomepageContentLocale(
          homepageContentSettings,
          sourceLocale,
          createEmptyHomepageContentLocale()
        ),
        enabledLocales: languageSettings.enabledLocales,
        sourceLocale,
        additionalInstructions
      },
      mode,
      targetLocale,
      { trace }
    );

    await writeAuditLog({
      action: "generate_homepage_seo_draft",
      entityType: "seo_settings",
      entityId: "homepage",
      metadata: {
        ...auditSummary,
        requestId,
        success: true
      }
    });
    trace.stage("response:ready", { ok: true, operation: "homepage_seo" });
    return { ok: true, requestId, mode, draft };
  } catch (error) {
    const failure = asProductLocalizationError(error);
    trace.error(`${failure.stage}:error`, failure, { operation: "homepage_seo" });
    await writeAuditLog({
      action: "generate_homepage_seo_draft",
      entityType: "seo_settings",
      entityId: "homepage",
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
