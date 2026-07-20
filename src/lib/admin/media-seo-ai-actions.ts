"use server";

import { randomUUID } from "crypto";
import { checkSuperAdminAccess } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { generateDeepSeekMediaSeoLocalization } from "@/lib/ai/deepseek-product-localization";
import { asProductLocalizationError, ProductLocalizationError } from "@/lib/ai/product-localization-result";
import { isMediaSeoLocale, normalizeMediaSeoEntry } from "@/lib/media-localized-seo";
import { getAiLocalizationSettingsStrict, AiLocalizationSettingsError } from "@/lib/settings/ai-localization-settings";
import { getSiteLanguageSettings } from "@/lib/settings/site-language-settings";

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

export async function generateMediaSeoLocalizationDraft(formData: FormData) {
  const requestId = randomUUID();
  try {
    const access = await checkSuperAdminAccess();
    if (!access.ok) {
      return { ok: false, requestId, error: access.reason === "AUTH_REQUIRED" ? "登录状态已失效，请重新登录。" : "当前账号没有图片 AI 本地化权限。" } as const;
    }
    const sourceLocaleValue = text(formData.get("sourceLocale"));
    if (!isMediaSeoLocale(sourceLocaleValue)) {
      return { ok: false, requestId, error: "请选择有效的源语言。" } as const;
    }
    const source = normalizeMediaSeoEntry({
      alt: text(formData.get("alt")),
      title: text(formData.get("title")),
      caption: text(formData.get("caption")),
      description: text(formData.get("description"))
    });
    if (!source.alt && !source.description) {
      return { ok: false, requestId, error: "请先填写至少一种语言的图片 ALT 或 Description。" } as const;
    }
    let requestedTargets: unknown = [];
    try {
      requestedTargets = JSON.parse(text(formData.get("targetLocales")) || "[]");
    } catch {
      return { ok: false, requestId, error: "目标语言设置无效。" } as const;
    }
    const [settings, languageSettings] = await Promise.all([
      getAiLocalizationSettingsStrict(),
      getSiteLanguageSettings()
    ]);
    const targetLocales = Array.isArray(requestedTargets)
      ? requestedTargets.filter((locale): locale is typeof sourceLocaleValue =>
          isMediaSeoLocale(locale)
          && locale !== sourceLocaleValue
          && languageSettings.enabledLocales.includes(locale)
        )
      : [];
    if (!targetLocales.length) {
      return { ok: false, requestId, error: "请至少选择一种目标语言。" } as const;
    }
    const draft = await generateDeepSeekMediaSeoLocalization(settings, {
      sourceLocale: sourceLocaleValue,
      source,
      targetLocales
    });
    await writeAuditLog({
      action: "generate_media_seo_ai_localization",
      entityType: "media",
      entityId: text(formData.get("imageId")) || "draft",
      after: {
        requestId,
        sourceLocale: sourceLocaleValue,
        generatedLocales: draft.translations.map((item) => item.locale),
        model: settings.deepseek.model
      }
    });
    return { ok: true, requestId, draft } as const;
  } catch (error) {
    const failure = error instanceof AiLocalizationSettingsError
      ? new ProductLocalizationError({
          code: error.reason === "API_KEY_DECRYPT_FAILED" ? "API_KEY_DECRYPT_FAILED" : "INVALID_SETTINGS",
          message: "AI 设置不可用，请检查 DeepSeek 配置。",
          stage: "settings"
        })
      : asProductLocalizationError(error);
    console.warn("Media SEO AI localization failed", { requestId, code: failure.code, stage: failure.stage });
    return { ok: false, requestId, error: `${failure.message}（请求 ID：${requestId}）` } as const;
  }
}
