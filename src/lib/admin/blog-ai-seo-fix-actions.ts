"use server";

import { routing, type Locale } from "@/i18n/routing";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { requireSuperAdmin } from "@/lib/auth/guards";
import {
  generateDeepSeekBlogSeoFix,
  type BlogAiSeoFixInput,
  type BlogAiSeoFixIssue
} from "@/lib/ai/deepseek-blog-seo-fix";
import { getAiLocalizationSettings } from "@/lib/settings/ai-localization-settings";

function readString(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function readLocale(value: string): Locale | null {
  return routing.locales.includes(value as Locale) ? value as Locale : null;
}

function readTags(value: string) {
  return value.split(",").map((item) => item.trim()).filter(Boolean).slice(0, 12);
}

function readNumber(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function readIssues(value: string): BlogAiSeoFixIssue[] {
  if (!value) return [];

  try {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item): BlogAiSeoFixIssue[] => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return [];
      const record = item as Record<string, unknown>;
      return [{
        key: String(record.key ?? "").trim(),
        severity: String(record.severity ?? "").trim(),
        message: String(record.message ?? "").trim(),
        suggestion: String(record.suggestion ?? "").trim() || undefined
      }];
    }).filter((issue) => issue.key && issue.message).slice(0, 50);
  } catch {
    return [];
  }
}

export async function generateBlogSeoFixPreview(formData: FormData) {
  await requireSuperAdmin("/admin/blog/posts");

  const locale = readLocale(readString(formData.get("locale")));
  if (!locale) {
    return { ok: false, error: "请选择有效的当前语言。" };
  }

  const input: BlogAiSeoFixInput = {
    locale,
    title: readString(formData.get("title")),
    slug: readString(formData.get("slug")),
    excerpt: readString(formData.get("excerpt")),
    content: readString(formData.get("content")),
    seoTitle: readString(formData.get("seoTitle")),
    focusKeyword: readString(formData.get("focusKeyword")),
    metaDescription: readString(formData.get("metaDescription")),
    ogTitle: readString(formData.get("ogTitle")),
    ogDescription: readString(formData.get("ogDescription")),
    tags: readTags(readString(formData.get("tags"))),
    qualityScore: readNumber(readString(formData.get("qualityScore"))),
    qualityStatus: readString(formData.get("qualityStatus")),
    qualityIssues: readIssues(readString(formData.get("qualityIssues")))
  };

  if (!input.title && !input.content) {
    return { ok: false, error: "当前语言标题和正文为空，无法生成 AI SEO 修复建议。" };
  }

  if (input.content.length > 20_000) {
    return {
      ok: false,
      error: "This article is too long for one AI SEO fix request. Please shorten the content or fix the SEO fields manually."
    };
  }

  try {
    const settings = await getAiLocalizationSettings();
    const preview = await generateDeepSeekBlogSeoFix(settings, input);

    await writeAuditLog({
      action: "generate_blog_ai_seo_fix",
      entityType: "blog_post",
      entityId: readString(formData.get("postId")) || "draft",
      entityLabel: input.title || "Blog AI SEO Fix",
      after: {
        locale,
        model: settings.deepseek.model,
        qualityScore: input.qualityScore,
        qualityStatus: input.qualityStatus,
        issueCount: input.qualityIssues.length
      }
    });

    return { ok: true, preview };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "AI SEO 修复建议生成失败，请稍后再试。"
    };
  }
}
