"use server";

import { routing, type Locale } from "@/i18n/routing";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { requireSuperAdmin } from "@/lib/auth/guards";
import {
  generateDeepSeekBlogLocalization,
  type BlogLocalizationInput
} from "@/lib/ai/deepseek-blog-localization";
import { getAiLocalizationSettings } from "@/lib/settings/ai-localization-settings";

function readString(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function readBoolean(formData: FormData, key: string, fallback = false) {
  const value = readString(formData.get(key));
  if (!value) return fallback;
  return value === "true";
}

function readLocale(value: string): Locale | null {
  return routing.locales.includes(value as Locale) ? value as Locale : null;
}

function readTags(value: string) {
  return value.split(",").map((item) => item.trim()).filter(Boolean).slice(0, 12);
}

export async function generateBlogLocalizationDraft(formData: FormData) {
  await requireSuperAdmin("/admin/blog/posts");

  const sourceLocale = readLocale(readString(formData.get("sourceLocale")));
  const targetLocale = readLocale(readString(formData.get("targetLocale")));

  if (!sourceLocale || !targetLocale) {
    return { ok: false, error: "请选择有效的源语言和目标语言。" };
  }

  if (sourceLocale === targetLocale) {
    return { ok: false, error: "源语言和目标语言不能相同。" };
  }

  const input: BlogLocalizationInput = {
    sourceLocale,
    targetLocale,
    generateSeoFields: readBoolean(formData, "generateSeoFields", true),
    generateLocalizedSlug: readBoolean(formData, "generateLocalizedSlug", true),
    source: {
      title: readString(formData.get("sourceTitle")),
      slug: readString(formData.get("sourceSlug")),
      excerpt: readString(formData.get("sourceExcerpt")),
      content: readString(formData.get("sourceContent")),
      seoTitle: readString(formData.get("sourceSeoTitle")),
      focusKeyword: readString(formData.get("sourceFocusKeyword")),
      metaDescription: readString(formData.get("sourceMetaDescription")),
      ogTitle: readString(formData.get("sourceOgTitle")),
      ogDescription: readString(formData.get("sourceOgDescription")),
      tags: readTags(readString(formData.get("sourceTags")))
    }
  };

  if (!input.source.title && !input.source.content) {
    return { ok: false, error: "源语言必须至少有标题或正文。" };
  }

  if (!input.source.content) {
    return { ok: false, error: "源语言正文为空，无法生成本地化草稿。" };
  }

  try {
    const settings = await getAiLocalizationSettings();
    const draft = await generateDeepSeekBlogLocalization(settings, input);

    await writeAuditLog({
      action: "generate_blog_ai_localization",
      entityType: "blog_post",
      entityId: readString(formData.get("postId")) || "draft",
      entityLabel: input.source.title || "Blog AI Localization",
      after: {
        sourceLocale,
        targetLocale,
        model: settings.deepseek.model,
        warnings: draft.warnings.map((warning) => warning.code)
      }
    });

    return { ok: true, draft };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "AI 生成失败，请稍后再试。"
    };
  }
}
