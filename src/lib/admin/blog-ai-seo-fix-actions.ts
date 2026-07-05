"use server";

import { revalidatePath } from "next/cache";
import { routing, type Locale } from "@/i18n/routing";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { normalizeBlogSlug } from "@/lib/blog";
import {
  generateDeepSeekBlogSeoFix,
  type BlogAiSeoFixInput,
  type BlogAiSeoFixIssue
} from "@/lib/ai/deepseek-blog-seo-fix";
import { normalizeBlogEditorLocale } from "@/lib/blog-settings-types";
import { prisma } from "@/lib/prisma";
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

function normalizeTagNames(value: string) {
  const parsed = (() => {
    try {
      const data = JSON.parse(value);
      return Array.isArray(data) ? data.map((item) => String(item ?? "")) : [];
    } catch {
      return value.split(",");
    }
  })();
  const seen = new Set<string>();
  return parsed.map((item) => item.trim().replace(/\s+/g, " ")).filter((item) => {
    if (!item || item.length > 40) return false;
    const key = item.toLocaleLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 10);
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

export async function createBlogSeoFixTags(formData: FormData) {
  await requireSuperAdmin("/admin/blog/posts");

  const locale = normalizeBlogEditorLocale(readString(formData.get("locale")) || "zh");
  const names = normalizeTagNames(readString(formData.get("tagNames")));
  if (!names.length) {
    return { ok: false as const, error: "请选择至少一个需要创建的 tag。" };
  }

  try {
    const tags: Array<{ id: string; name: string }> = [];
    const skipped: string[] = [];

    for (const name of names) {
      const existing = await prisma.blogTagTranslation.findFirst({
        where: { locale, name },
        include: { tag: true }
      });

      if (existing) {
        if (existing.tag.status === "active") {
          tags.push({ id: existing.tag.id, name: existing.name });
        } else {
          skipped.push(`${name}（同名 tag 已隐藏）`);
        }
        continue;
      }

      const baseSlug = normalizeBlogSlug(name) || "tag";
      let slug = baseSlug;
      let suffix = 2;
      while (await prisma.blogTagTranslation.findUnique({ where: { locale_slug: { locale, slug } }, select: { id: true } })) {
        slug = `${baseSlug}-${suffix}`;
        suffix += 1;
      }

      const tag = await prisma.blogTag.create({
        data: {
          status: "active",
          sortOrder: await prisma.blogTag.count(),
          translations: { create: { locale, name, slug } }
        }
      });
      tags.push({ id: tag.id, name });
      await writeAuditLog({
        action: "create_blog_ai_seo_fix_tag",
        entityType: "blog_tag",
        entityId: tag.id,
        entityLabel: name,
        after: { locale, slug, status: "active" }
      });
    }

    revalidatePath("/admin/blog/posts");
    revalidatePath("/admin/blog/tags");
    revalidatePath("/blog");

    return {
      ok: true as const,
      tags,
      skipped,
      message: tags.length ? "缺失的 Tags 已创建并应用到当前表单。请点击「保存文章」后，才会关联到这篇文章。" : "没有创建新的 tag。"
    };
  } catch {
    return { ok: false as const, error: "创建 tag 失败，请稍后再试。" };
  }
}
