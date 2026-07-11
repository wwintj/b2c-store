"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { routing } from "@/i18n/routing";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { requireSuperAdmin } from "@/lib/auth/guards";
import {
  createBlogSlugFallback,
  isBlogCategoryStatus,
  isBlogPostStatus,
  isBlogTagStatus,
  normalizeBlogSlug
} from "@/lib/blog";
import { collectPublishedBlogPostUrlsForIndexNow } from "@/lib/blog-url";
import { prisma } from "@/lib/prisma";
import { normalizeBlogEditorLocale } from "@/lib/blog-settings-types";
import { submitUrlsToIndexNow, type IndexNowSubmitResult } from "@/lib/seo/indexnow";
import { getSeoSettings } from "@/lib/seo/seo-settings";
import {
  applyBlogSeoLifecycle,
  collectBlogLifecyclePaths,
  collectBlogLifecyclePathsForPost,
  validateBlogLifecycleTargetPath,
  type BlogSeoLifecycleMode
} from "@/lib/seo/blog-url-lifecycle";
import {
  getSearchEngineSubmissionSettings,
  saveSearchEngineSubmissionSettings
} from "@/lib/seo/search-engine-submission-settings";
import { saveUploadedFile } from "@/lib/uploads/file-storage";
import { generateImageVariants } from "@/lib/media-image-variants";
import { saveMediaImageManifestEntry } from "@/lib/media-image-manifest";

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function redirectWithError(path: string, error: string): never {
  redirect(`${path}${path.includes("?") ? "&" : "?"}error=${encodeURIComponent(error)}`);
}

function parseDate(value: string) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function int(value: FormDataEntryValue | null) {
  const parsed = Number.parseInt(text(value), 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

function postEditPath(id?: string) {
  return id ? `/admin/blog/posts/${id}/edit` : "/admin/blog/posts/new";
}

function isBlogSeoLifecycleMode(value: string): value is BlogSeoLifecycleMode {
  return value === "redirect" || value === "gone" || value === "draft" || value === "noindex_archived" || value === "hard_delete";
}

function safeQueryMessage(value: string | undefined) {
  return (value || "").replace(/\s+/g, " ").trim().slice(0, 180);
}

function appendIndexNowRedirectParams(
  path: string,
  status: string,
  result: IndexNowSubmitResult,
  skippedLanguages: string[] = [],
  seoRedirect?: { count: number; locales: string[] }
) {
  const params = new URLSearchParams();
  params.set("saved", status);
  params.set("ixn", result.status);
  if (result.submittedCount) params.set("ixnCount", String(result.submittedCount));
  if (skippedLanguages.length) params.set("ixnSkipped", skippedLanguages.join(","));
  if (result.reason) params.set("ixnReason", result.reason);
  if (result.error) params.set("ixnError", safeQueryMessage(result.error));
  if (seoRedirect?.count) {
    params.set("seoRedirectCount", String(seoRedirect.count));
    params.set("seoRedirectLocales", seoRedirect.locales.join(","));
  }
  return `${path}?${params.toString()}`;
}

async function submitPublishedBlogPostUrlsToIndexNow(status: string, translations: ReturnType<typeof readPostTranslations>) {
  if (status !== "published") {
    return {
      result: {
        status: "skipped",
        submittedAt: new Date().toISOString(),
        submittedUrls: [],
        submittedCount: 0,
        reason: "not_published"
      } satisfies IndexNowSubmitResult,
      skippedLanguages: []
    };
  }

  const [seoSettings, indexNowSettings] = await Promise.all([
    getSeoSettings(),
    getSearchEngineSubmissionSettings()
  ]);
  const { urls, skippedLanguages } = collectPublishedBlogPostUrlsForIndexNow(translations, seoSettings.siteUrl);
  const result = await submitUrlsToIndexNow({
    urls,
    settings: indexNowSettings,
    siteUrl: seoSettings.siteUrl
  });

  if (result.status === "submitted" || result.status === "failed") {
    try {
      await saveSearchEngineSubmissionSettings({
        ...indexNowSettings,
        indexNow: {
          ...indexNowSettings.indexNow,
          lastSubmittedAt: result.submittedAt,
          lastSubmission: {
            submittedAt: result.submittedAt,
            urls: result.submittedUrls,
            success: result.status === "submitted",
            status: result.httpStatus ?? 0,
            message: result.message || result.error || (result.status === "submitted" ? "IndexNow accepted the URLs." : "IndexNow submission failed.")
          }
        }
      });
    } catch (error) {
      console.error("Failed to persist Blog IndexNow submission result", error instanceof Error ? error.message : error);
    }
  }

  return { result, skippedLanguages };
}

function readPostTranslations(formData: FormData) {
  return routing.locales.flatMap((locale) => {
    const title = text(formData.get(`title_${locale}`));
    const content = text(formData.get(`content_${locale}`));
    const hasAny = title || content || text(formData.get(`slug_${locale}`));
    if (!hasAny) return [];
    const slug = normalizeBlogSlug(text(formData.get(`slug_${locale}`))) || `${createBlogSlugFallback()}-${locale}`;
    return [{
      locale,
      title,
      slug,
      excerpt: text(formData.get(`excerpt_${locale}`)) || null,
      content,
      seoTitle: text(formData.get(`seoTitle_${locale}`)) || null,
      focusKeyword: text(formData.get(`focusKeyword_${locale}`)) || null,
      metaDescription: text(formData.get(`metaDescription_${locale}`)) || null,
      ogTitle: text(formData.get(`ogTitle_${locale}`)) || null,
      ogDescription: text(formData.get(`ogDescription_${locale}`)) || null,
      ogImageUrl: text(formData.get(`ogImageUrl_${locale}`)) || null
    }];
  });
}

export async function saveBlogPost(formData: FormData) {
  const id = text(formData.get("id"));
  const path = postEditPath(id);
  await requireSuperAdmin(path);
  const translations = readPostTranslations(formData);
  if (!translations.length || translations.some((item) => !item.title || !item.content || !item.slug)) {
    redirectWithError(path, "missing_required_fields");
  }

  const primary = translations.find((item) => item.locale === "zh") || translations.find((item) => item.locale === "en") || translations[0];
  const statusInput = text(formData.get("status"));
  const status = isBlogPostStatus(statusInput) ? statusInput : "draft";
  const categoryId = text(formData.get("categoryId")) || null;
  const coverImageUrl = text(formData.get("coverImageUrl")) || null;
  const sortOrder = int(formData.get("sortOrder"));
  const tagIds = Array.from(new Set(formData.getAll("tagIds").map((value) => text(value)).filter(Boolean)));
  const before = id ? await prisma.blogPost.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      categoryId: true,
      publishedAt: true,
      translations: {
        select: {
          locale: true,
          title: true,
          slug: true,
          content: true
        }
      }
    }
  }) : null;
  const submittedPublishedAt = parseDate(text(formData.get("publishedAt")));
  const publishedAt = status === "published" || status === "noindex_archived"
    ? submittedPublishedAt ?? before?.publishedAt ?? new Date()
    : null;

  try {
    const saved = await prisma.$transaction(async (tx) => {
      const post = id
        ? await tx.blogPost.update({
            where: { id },
            data: {
              slug: primary.slug, title: primary.title, excerpt: primary.excerpt, content: primary.content,
              seoTitle: primary.seoTitle, seoDescription: primary.metaDescription,
              coverImageUrl, categoryId, sortOrder, status, publishedAt
            }
          })
        : await tx.blogPost.create({
            data: {
              slug: primary.slug, title: primary.title, excerpt: primary.excerpt, content: primary.content,
              seoTitle: primary.seoTitle, seoDescription: primary.metaDescription,
              coverImageUrl, categoryId, sortOrder, status, publishedAt
            }
          });

      await tx.blogPostTranslation.deleteMany({
        where: { postId: post.id, locale: { notIn: translations.map((item) => item.locale) } }
      });
      for (const translation of translations) {
        await tx.blogPostTranslation.upsert({
          where: { postId_locale: { postId: post.id, locale: translation.locale } },
          create: { postId: post.id, ...translation },
          update: translation
        });
      }
      await tx.blogPostTag.deleteMany({ where: { postId: post.id } });
      if (tagIds.length) {
        await tx.blogPostTag.createMany({ data: tagIds.map((tagId) => ({ postId: post.id, tagId })), skipDuplicates: true });
      }
      return post;
    });

    await writeAuditLog({
      action: id ? "update_blog_post" : "create_blog_post",
      entityType: "blog_post",
      entityId: saved.id,
      entityLabel: primary.title,
      before,
      after: { status, categoryId, tagIds, sortOrder, publishedAt, locales: translations.map((item) => item.locale) }
    });
    revalidatePath("/admin/blog/posts");
    revalidatePath("/blog");
    let slugRedirectIndexNow: IndexNowSubmitResult | null = null;
    const slugRedirectLocales: string[] = [];
    if (before?.status === "published") {
      const beforeByLocale = new Map(before.translations.map((item) => [item.locale, item]));
      for (const translation of translations) {
        const previous = beforeByLocale.get(translation.locale);
        if (!previous || previous.slug === translation.slug) continue;
        const [oldPath] = await collectBlogLifecyclePaths([previous]);
        const [newPath] = await collectBlogLifecyclePaths([translation]);
        if (!oldPath || !newPath || oldPath.path === newPath.path) continue;
        const lifecycleResult = await applyBlogSeoLifecycle({
          sourcePaths: [oldPath.path],
          mode: "redirect",
          targetPath: newPath.path,
          note: `Blog slug changed: ${oldPath.path} -> ${newPath.path}`
        });
        slugRedirectIndexNow = lifecycleResult.indexNow;
        slugRedirectLocales.push(translation.locale);
        revalidatePath(oldPath.path);
        revalidatePath(newPath.path);
      }
    }
    const indexNow = slugRedirectIndexNow
      ? { result: slugRedirectIndexNow, skippedLanguages: [] }
      : await submitPublishedBlogPostUrlsToIndexNow(status, translations);
    redirect(appendIndexNowRedirectParams(
      `/admin/blog/posts/${saved.id}/edit`,
      status,
      indexNow.result,
      indexNow.skippedLanguages,
      slugRedirectLocales.length ? { count: slugRedirectLocales.length, locales: slugRedirectLocales } : undefined
    ));
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      redirectWithError(path, "slug_exists");
    }
    throw error;
  }
}

function readCategoryTranslations(formData: FormData) {
  return routing.locales.flatMap((locale) => {
    const name = text(formData.get(`name_${locale}`));
    const rawSlug = text(formData.get(`slug_${locale}`));
    if (!name && !rawSlug) return [];
    return [{
      locale,
      name,
      slug: normalizeBlogSlug(rawSlug || name) || "category",
      description: text(formData.get(`description_${locale}`)) || null,
      seoTitle: text(formData.get(`seoTitle_${locale}`)) || null,
      focusKeyword: text(formData.get(`focusKeyword_${locale}`)) || null,
      metaDescription: text(formData.get(`metaDescription_${locale}`)) || null
    }];
  });
}

export async function saveBlogCategory(formData: FormData) {
  const id = text(formData.get("id"));
  await requireSuperAdmin("/admin/blog/categories");
  const translations = readCategoryTranslations(formData);
  if (!translations.length || translations.some((item) => !item.name || !item.slug)) {
    redirectWithError(`/admin/blog/categories${id ? `?edit=${id}` : ""}`, "missing_required_fields");
  }
  const statusInput = text(formData.get("status"));
  const status = isBlogCategoryStatus(statusInput) ? statusInput : "active";
  const sortOrder = int(formData.get("sortOrder"));
  for (const translation of translations) {
    const baseSlug = translation.slug;
    let suffix = 2;
    while (await prisma.blogCategoryTranslation.findFirst({ where: { locale: translation.locale, slug: translation.slug, ...(id ? { categoryId: { not: id } } : {}) }, select: { id: true } })) {
      translation.slug = `${baseSlug}-${suffix}`;
      suffix += 1;
    }
  }
  try {
    const category = await prisma.$transaction(async (tx) => {
      const saved = id
        ? await tx.blogCategory.update({ where: { id }, data: { status, sortOrder } })
        : await tx.blogCategory.create({ data: { status, sortOrder } });
      await tx.blogCategoryTranslation.deleteMany({ where: { categoryId: saved.id, locale: { notIn: translations.map((item) => item.locale) } } });
      for (const translation of translations) {
        await tx.blogCategoryTranslation.upsert({
          where: { categoryId_locale: { categoryId: saved.id, locale: translation.locale } },
          create: { categoryId: saved.id, ...translation },
          update: translation
        });
      }
      return saved;
    });
    await writeAuditLog({
      action: id ? "update_blog_category" : "create_blog_category",
      entityType: "blog_category",
      entityId: category.id,
      entityLabel: translations[0].name,
      after: { status, sortOrder, locales: translations.map((item) => item.locale) }
    });
    revalidatePath("/admin/blog/categories");
    redirect("/admin/blog/categories?saved=1");
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      redirectWithError(`/admin/blog/categories${id ? `?edit=${id}` : ""}`, "slug_exists");
    }
    throw error;
  }
}

export async function moveBlogCategory(formData: FormData) {
  await requireSuperAdmin("/admin/blog/categories");
  const id = text(formData.get("id"));
  const direction = text(formData.get("direction"));
  const categories = await prisma.blogCategory.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], select: { id: true } });
  const index = categories.findIndex((item) => item.id === id);
  const targetIndex = direction === "up" ? index - 1 : index + 1;
  if (index >= 0 && targetIndex >= 0 && targetIndex < categories.length) {
    await prisma.$transaction([
      prisma.blogCategory.update({ where: { id }, data: { sortOrder: targetIndex } }),
      prisma.blogCategory.update({ where: { id: categories[targetIndex].id }, data: { sortOrder: index } })
    ]);
    await writeAuditLog({ action: "reorder_blog_category", entityType: "blog_category", entityId: id, after: { direction } });
  }
  revalidatePath("/admin/blog/categories");
  redirect("/admin/blog/categories?notice=reordered");
}

export async function toggleBlogCategoryStatus(formData: FormData) {
  await requireSuperAdmin("/admin/blog/categories");
  const id = text(formData.get("id"));
  const category = await prisma.blogCategory.findUnique({ where: { id }, select: { status: true } });
  if (!category) redirect("/admin/blog/categories?error=not_found");
  const status = category.status === "active" ? "hidden" : "active";
  await prisma.blogCategory.update({ where: { id }, data: { status } });
  await writeAuditLog({ action: "toggle_blog_category_status", entityType: "blog_category", entityId: id, before: { status: category.status }, after: { status } });
  revalidatePath("/admin/blog/categories");
  revalidatePath("/blog");
  redirect(`/admin/blog/categories?notice=${status}`);
}

function readTagTranslations(formData: FormData) {
  return routing.locales.flatMap((locale) => {
    const name = text(formData.get(`name_${locale}`));
    const rawSlug = text(formData.get(`slug_${locale}`));
    if (!name && !rawSlug) return [];
    return [{
      locale,
      name,
      slug: normalizeBlogSlug(rawSlug || name) || "tag",
      description: text(formData.get(`description_${locale}`)) || null,
      seoTitle: text(formData.get(`seoTitle_${locale}`)) || null,
      focusKeyword: text(formData.get(`focusKeyword_${locale}`)) || null,
      metaDescription: text(formData.get(`metaDescription_${locale}`)) || null
    }];
  });
}

export async function saveBlogTag(formData: FormData) {
  const id = text(formData.get("id"));
  await requireSuperAdmin("/admin/blog/tags");
  const translations = readTagTranslations(formData);
  if (!translations.length || translations.some((item) => !item.name || !item.slug)) {
    redirectWithError(`/admin/blog/tags${id ? `?edit=${id}` : ""}`, "missing_required_fields");
  }
  const statusInput = text(formData.get("status"));
  const status = isBlogTagStatus(statusInput) ? statusInput : "active";
  const sortOrder = int(formData.get("sortOrder"));
  for (const translation of translations) {
    const baseSlug = translation.slug;
    let suffix = 2;
    while (await prisma.blogTagTranslation.findFirst({ where: { locale: translation.locale, slug: translation.slug, ...(id ? { tagId: { not: id } } : {}) }, select: { id: true } })) {
      translation.slug = `${baseSlug}-${suffix}`;
      suffix += 1;
    }
  }
  try {
    const tag = await prisma.$transaction(async (tx) => {
      const saved = id
        ? await tx.blogTag.update({ where: { id }, data: { status, sortOrder } })
        : await tx.blogTag.create({ data: { status, sortOrder } });
      await tx.blogTagTranslation.deleteMany({ where: { tagId: saved.id, locale: { notIn: translations.map((item) => item.locale) } } });
      for (const translation of translations) {
        await tx.blogTagTranslation.upsert({
          where: { tagId_locale: { tagId: saved.id, locale: translation.locale } },
          create: { tagId: saved.id, ...translation },
          update: translation
        });
      }
      return saved;
    });
    await writeAuditLog({ action: id ? "update_blog_tag" : "create_blog_tag", entityType: "blog_tag", entityId: tag.id, entityLabel: translations[0].name, after: { status, sortOrder, locales: translations.map((item) => item.locale) } });
    revalidatePath("/admin/blog/tags");
    revalidatePath("/blog");
    redirect("/admin/blog/tags?saved=1");
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      redirectWithError(`/admin/blog/tags${id ? `?edit=${id}` : ""}`, "slug_exists");
    }
    throw error;
  }
}

export async function moveBlogTag(formData: FormData) {
  await requireSuperAdmin("/admin/blog/tags");
  const id = text(formData.get("id"));
  const direction = text(formData.get("direction"));
  const tags = await prisma.blogTag.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], select: { id: true } });
  const index = tags.findIndex((item) => item.id === id);
  const targetIndex = direction === "up" ? index - 1 : index + 1;
  if (index >= 0 && targetIndex >= 0 && targetIndex < tags.length) {
    await prisma.$transaction([
      prisma.blogTag.update({ where: { id }, data: { sortOrder: targetIndex } }),
      prisma.blogTag.update({ where: { id: tags[targetIndex].id }, data: { sortOrder: index } })
    ]);
    await writeAuditLog({ action: "reorder_blog_tag", entityType: "blog_tag", entityId: id, after: { direction } });
  }
  revalidatePath("/admin/blog/tags");
  redirect("/admin/blog/tags?notice=reordered");
}

export async function toggleBlogTagStatus(formData: FormData) {
  await requireSuperAdmin("/admin/blog/tags");
  const id = text(formData.get("id"));
  const tag = await prisma.blogTag.findUnique({ where: { id }, select: { status: true } });
  if (!tag) redirect("/admin/blog/tags?error=not_found");
  const status = tag.status === "active" ? "hidden" : "active";
  await prisma.blogTag.update({ where: { id }, data: { status } });
  await writeAuditLog({ action: "toggle_blog_tag_status", entityType: "blog_tag", entityId: id, before: { status: tag.status }, after: { status } });
  revalidatePath("/admin/blog/tags");
  revalidatePath("/admin/blog/posts");
  revalidatePath("/blog");
  redirect(`/admin/blog/tags?notice=${status}`);
}

export async function createBlogTagInline(nameInput: string, localeInput: string = "zh") {
  await requireSuperAdmin("/admin/blog/posts/new");
  const locale = normalizeBlogEditorLocale(localeInput);
  const name = nameInput.trim().slice(0, 100);
  if (!name) return { ok: false as const, message: "請輸入標籤名稱。" };
  const existing = await prisma.blogTagTranslation.findFirst({
    where: { locale, name },
    include: { tag: true }
  });
  if (existing) {
    return existing.tag.status === "active"
      ? { ok: true as const, tag: { id: existing.tag.id, name: existing.name }, message: "已選擇現有標籤。" }
      : { ok: false as const, message: "同名標籤目前已隱藏，請先到標籤管理中啟用。" };
  }

  const baseSlug = normalizeBlogSlug(name) || "tag";
  let slug = baseSlug;
  let suffix = 2;
  while (await prisma.blogTagTranslation.findUnique({ where: { locale_slug: { locale, slug } }, select: { id: true } })) {
    slug = `${baseSlug}-${suffix}`;
    suffix += 1;
  }

  try {
    const tag = await prisma.blogTag.create({
      data: {
        status: "active",
        sortOrder: await prisma.blogTag.count(),
        translations: { create: { locale, name, slug } }
      }
    });
    await writeAuditLog({ action: "create_blog_tag_inline", entityType: "blog_tag", entityId: tag.id, entityLabel: name, after: { locale, slug, status: "active" } });
    revalidatePath("/admin/blog/tags");
    revalidatePath("/admin/blog/posts");
    return { ok: true as const, tag: { id: tag.id, name }, message: `標籤「${name}」已建立並選取。` };
  } catch {
    return { ok: false as const, message: "建立標籤失敗，請稍後再試。" };
  }
}

export async function toggleBlogPostStatus(formData: FormData) {
  await requireSuperAdmin("/admin/blog/posts");
  const id = text(formData.get("id"));
  const post = await prisma.blogPost.findUnique({ where: { id }, select: { status: true, publishedAt: true, title: true } });
  if (!post || post.status === "archived") return { ok: false as const, message: "文章不存在或已在回收站。" };
  if (post.status === "published") {
    return { ok: false as const, message: "已发布文章请使用 SEO 安全处理，避免旧 URL 直接变成 404。" };
  }
  const status = post.status === "published" ? "draft" : "published";
  await prisma.blogPost.update({ where: { id }, data: { status, publishedAt: status === "published" ? post.publishedAt || new Date() : null } });
  await writeAuditLog({ action: status === "published" ? "publish_blog_post" : "unpublish_blog_post", entityType: "blog_post", entityId: id, entityLabel: post.title, before: { status: post.status }, after: { status } });
  revalidatePath("/admin/blog/posts");
  revalidatePath("/blog");
  return { ok: true as const, message: status === "published" ? "文章已发布。" : "文章已转为草稿。" };
}

export async function archiveBlogPost(formData: FormData) {
  await requireSuperAdmin("/admin/blog/posts");
  const id = text(formData.get("id"));
  const post = await prisma.blogPost.findUnique({ where: { id }, select: { status: true, title: true } });
  if (!post || post.status === "archived") return { ok: false as const, message: "文章不存在或已在回收站。" };
  if (post.status === "published") {
    return { ok: false as const, message: "已发布文章请使用 SEO 安全处理，避免旧 URL 直接变成 404。" };
  }
  await prisma.blogPost.update({ where: { id }, data: { status: "archived", publishedAt: null } });
  await writeAuditLog({ action: "archive_blog_post", entityType: "blog_post", entityId: id, entityLabel: post.title, before: { status: post.status }, after: { status: "archived" } });
  revalidatePath("/admin/blog/posts");
  revalidatePath("/blog");
  return { ok: true as const, message: "文章已移入回收站。" };
}

export async function applyBlogSeoSafeDelete(formData: FormData) {
  await requireSuperAdmin("/admin/blog/posts");
  const id = text(formData.get("id"));
  const modeInput = text(formData.get("seoMode"));
  const mode = isBlogSeoLifecycleMode(modeInput) ? modeInput : null;
  const targetPath = text(formData.get("targetPath"));
  const confirmation = text(formData.get("confirmation"));
  if (!id || !mode) {
    return { ok: false as const, message: "请选择有效的 SEO 处理方式。" };
  }

  const post = await prisma.blogPost.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      publishedAt: true,
      title: true,
      slug: true,
      translations: {
        select: {
          locale: true,
          title: true,
          slug: true,
          content: true
        }
      }
    }
  });
  if (!post) {
    return { ok: false as const, message: "文章不存在。" };
  }

  const paths = await collectBlogLifecyclePathsForPost(id);
  const sourcePaths = paths.map((item) => item.path);
  if (mode === "redirect") {
    const validation = validateBlogLifecycleTargetPath(sourcePaths, targetPath);
    if (!validation.ok) {
      return { ok: false as const, message: validation.error === "source_target_same" ? "重定向目标不能和旧 URL 相同。" : "重定向目标必须是有效的站内路径。" };
    }
  }
  if (mode === "hard_delete" && confirmation !== "DELETE") {
    return { ok: false as const, message: "请输入 DELETE 确认永久删除。" };
  }

  const lifecycle = await applyBlogSeoLifecycle({
    sourcePaths,
    mode,
    targetPath,
    note: `Blog SEO safe ${mode}: ${post.title || post.slug}`
  });

  if (mode === "hard_delete") {
    await prisma.$transaction(async (tx) => {
      await tx.blogPostTag.deleteMany({ where: { postId: id } });
      await tx.blogPostTranslation.deleteMany({ where: { postId: id } });
      await tx.blogPost.delete({ where: { id } });
    });
  } else {
    await prisma.blogPost.update({
      where: { id },
      data: mode === "noindex_archived"
        ? { status: "noindex_archived", publishedAt: post.publishedAt || new Date() }
        : mode === "draft"
          ? { status: "draft", publishedAt: null }
          : { status: "archived", publishedAt: null }
    });
  }

  await writeAuditLog({
    action: "blog_seo_safe_delete",
    entityType: "blog_post",
    entityId: id,
    entityLabel: post.title,
    before: { status: post.status, publishedAt: post.publishedAt, paths: sourcePaths },
    after: { mode, targetPath: mode === "redirect" ? targetPath : undefined, rulesChanged: lifecycle.rulesChanged, indexNow: lifecycle.indexNow.status }
  });

  revalidatePath("/admin/blog/posts");
  revalidatePath("/admin/blog/posts?status=archived");
  revalidatePath("/blog");
  revalidatePath("/sitemap.xml");

  const indexNowLabel = lifecycle.indexNow.status === "submitted"
    ? `IndexNow 已提交 ${lifecycle.indexNow.submittedCount} 个 URL。`
    : lifecycle.indexNow.status === "failed"
      ? `IndexNow 提交失败但不影响操作：${lifecycle.indexNow.error || lifecycle.indexNow.message || "请稍后手动重试"}。`
      : `IndexNow 已跳过：${lifecycle.indexNow.reason || "无需提交"}。`;
  return {
    ok: true as const,
    message: mode === "redirect"
      ? `已归档文章，并为旧 URL 创建 301 重定向。${indexNowLabel}`
      : mode === "gone"
        ? `已归档文章，并为旧 URL 设置 410 Gone。${indexNowLabel}`
        : mode === "noindex_archived"
          ? `文章已设为 noindex 归档，页面仍可访问但不进入 sitemap。${indexNowLabel}`
          : mode === "draft"
            ? `文章已转为草稿。${indexNowLabel}`
            : `文章已永久删除。${indexNowLabel}`
  };
}

export async function restoreBlogPost(formData: FormData) {
  await requireSuperAdmin("/admin/blog/posts?status=archived");
  const id = text(formData.get("id"));
  const post = await prisma.blogPost.findUnique({ where: { id }, select: { status: true, title: true } });
  if (!post || post.status !== "archived") return { ok: false as const, message: "文章不存在或不在回收站。" };
  await prisma.blogPost.update({ where: { id }, data: { status: "draft", publishedAt: null } });
  await writeAuditLog({ action: "restore_blog_post", entityType: "blog_post", entityId: id, entityLabel: post.title, before: { status: "archived" }, after: { status: "draft" } });
  revalidatePath("/admin/blog/posts");
  return { ok: true as const, message: "文章已恢復為草稿。" };
}

export async function permanentlyDeleteBlogPost(formData: FormData) {
  await requireSuperAdmin("/admin/blog/posts?status=archived");
  const id = text(formData.get("id"));
  const confirmation = text(formData.get("confirmation"));
  if (confirmation !== "DELETE") return { ok: false as const, message: "请输入 DELETE 确认永久删除。" };
  const post = await prisma.$transaction(async (tx) => {
    const target = await tx.blogPost.findUnique({ where: { id }, select: { id: true, status: true, title: true, slug: true } });
    if (!target || target.status !== "archived") return null;
    await tx.blogPostTag.deleteMany({ where: { postId: id } });
    await tx.blogPostTranslation.deleteMany({ where: { postId: id } });
    await tx.blogPost.delete({ where: { id } });
    return target;
  });
  if (!post) return { ok: false as const, message: "只有回收站文章可以永久删除。" };
  await writeAuditLog({ action: "permanently_delete_blog_post", entityType: "blog_post", entityId: id, entityLabel: post.title, before: { status: post.status, slug: post.slug }, after: { deleted: true } });
  revalidatePath("/admin/blog/posts");
  return { ok: true as const, message: "文章已永久删除。" };
}

export async function bulkRestoreBlogPosts(formData: FormData) {
  await requireSuperAdmin("/admin/blog/posts?status=archived");
  const ids = Array.from(new Set(formData.getAll("ids").map((value) => text(value)).filter(Boolean))).slice(0, 100);
  if (!ids.length) return { ok: false as const, message: "请先选择文章。" };
  const restored = await prisma.$transaction(async (tx) => {
    const posts = await tx.blogPost.findMany({ where: { id: { in: ids } }, select: { id: true, status: true } });
    if (posts.length !== ids.length || posts.some((post) => post.status !== "archived")) return false;
    await tx.blogPost.updateMany({ where: { id: { in: ids }, status: "archived" }, data: { status: "draft", publishedAt: null } });
    return true;
  });
  if (!restored) return { ok: false as const, message: "批量恢复只能处理回收站文章。" };
  await writeAuditLog({ action: "bulk_restore_blog_posts", entityType: "blog_post", after: { ids, status: "draft" } });
  revalidatePath("/admin/blog/posts");
  return { ok: true as const, message: `已恢复 ${ids.length} 篇文章为草稿。` };
}

export async function bulkPermanentlyDeleteBlogPosts(formData: FormData) {
  await requireSuperAdmin("/admin/blog/posts?status=archived");
  const ids = Array.from(new Set(formData.getAll("ids").map((value) => text(value)).filter(Boolean))).slice(0, 100);
  const confirmation = text(formData.get("confirmation"));
  if (!ids.length) return { ok: false as const, message: "请先选择文章。" };
  if (confirmation !== "DELETE") return { ok: false as const, message: "请输入 DELETE 确认永久删除。" };
  const posts = await prisma.$transaction(async (tx) => {
    const targets = await tx.blogPost.findMany({ where: { id: { in: ids } }, select: { id: true, status: true, title: true, slug: true } });
    if (targets.length !== ids.length || targets.some((post) => post.status !== "archived")) return null;
    await tx.blogPostTag.deleteMany({ where: { postId: { in: ids } } });
    await tx.blogPostTranslation.deleteMany({ where: { postId: { in: ids } } });
    await tx.blogPost.deleteMany({ where: { id: { in: ids }, status: "archived" } });
    return targets;
  });
  if (!posts) return { ok: false as const, message: "批量永久删除只能处理回收站文章。" };
  await writeAuditLog({ action: "bulk_permanently_delete_blog_posts", entityType: "blog_post", before: { posts: posts.map((post) => ({ id: post.id, title: post.title, slug: post.slug })) }, after: { ids, deleted: true } });
  revalidatePath("/admin/blog/posts");
  return { ok: true as const, message: `已永久删除 ${ids.length} 篇文章。` };
}

export async function bulkUpdateBlogPosts(formData: FormData) {
  await requireSuperAdmin("/admin/blog/posts");
  const ids = Array.from(new Set(formData.getAll("ids").map((value) => text(value)).filter(Boolean))).slice(0, 100);
  const action = text(formData.get("action"));
  if (!ids.length) return { ok: false as const, message: "請先選擇文章。" };
  if (action !== "publish" && action !== "draft" && action !== "archive") return { ok: false as const, message: "請選擇批量操作。" };
  const posts = await prisma.blogPost.findMany({ where: { id: { in: ids }, status: { not: "archived" } }, select: { id: true, status: true, publishedAt: true } });
  if (!posts.length) return { ok: false as const, message: "沒有可處理的文章。" };
  if ((action === "draft" || action === "archive") && posts.some((post) => post.status === "published")) {
    return { ok: false as const, message: "已发布文章请逐篇使用 SEO 安全处理，避免批量操作产生旧 URL 风险。" };
  }
  await prisma.$transaction(posts.map((post) => prisma.blogPost.update({
    where: { id: post.id },
    data: action === "publish"
      ? { status: "published", publishedAt: post.publishedAt || new Date() }
      : action === "draft"
        ? { status: "draft", publishedAt: null }
        : { status: "archived", publishedAt: null }
  })));
  await writeAuditLog({ action: `bulk_${action}_blog_posts`, entityType: "blog_post", after: { ids: posts.map((post) => post.id), status: action === "archive" ? "archived" : action === "publish" ? "published" : "draft" } });
  revalidatePath("/admin/blog/posts");
  revalidatePath("/blog");
  return { ok: true as const, message: `批量操作完成，共處理 ${posts.length} 篇文章。` };
}

export async function duplicateBlogPost(formData: FormData) {
  await requireSuperAdmin("/admin/blog/posts");
  const id = text(formData.get("id"));
  const source = await prisma.blogPost.findUnique({ where: { id }, include: { translations: true, tags: true } });
  if (!source) return;
  const token = Date.now().toString(36);
  const translations = source.translations.map((translation) => ({
    locale: translation.locale,
    title: `${translation.title}${translation.locale === "zh" ? " 副本" : " Copy"}`,
    slug: `${translation.slug}-copy-${token}`,
    excerpt: translation.excerpt,
    content: translation.content,
    seoTitle: translation.seoTitle,
    focusKeyword: translation.focusKeyword,
    metaDescription: translation.metaDescription,
    ogTitle: translation.ogTitle,
    ogDescription: translation.ogDescription,
    ogImageUrl: translation.ogImageUrl
  }));
  const primary = translations.find((item) => item.locale === "zh") || translations.find((item) => item.locale === "en") || translations[0];
  const copy = await prisma.blogPost.create({
    data: {
      slug: primary ? primary.slug : `${source.slug}-copy-${token}`,
      title: primary?.title || `${source.title} Copy`,
      excerpt: primary?.excerpt || source.excerpt,
      content: primary?.content || source.content,
      coverImageUrl: source.coverImageUrl,
      status: "draft",
      categoryId: source.categoryId,
      sortOrder: source.sortOrder,
      publishedAt: null,
      seoTitle: primary?.seoTitle || source.seoTitle,
      seoDescription: primary?.metaDescription || source.seoDescription,
      translations: { create: translations },
      tags: { create: source.tags.map((item) => ({ tagId: item.tagId })) }
    }
  });
  await writeAuditLog({ action: "duplicate_blog_post", entityType: "blog_post", entityId: copy.id, entityLabel: copy.title, before: { sourceId: id }, after: { status: "draft" } });
  revalidatePath("/admin/blog/posts");
  redirect(`/admin/blog/posts/${copy.id}/edit?saved=draft`);
}

export async function uploadBlogImage(formData: FormData) {
  await requireSuperAdmin("/admin/blog/posts");
  const file = formData.get("image");
  if (!(file instanceof File) || !file.name || file.size === 0) return { ok: false, message: "請選擇要上傳的圖片。" };
  try {
    const metadata = await saveUploadedFile(file, "blogImage", "uploads/blog/images");
    try {
      const optimization = await generateImageVariants(metadata.url);
      if (optimization) await saveMediaImageManifestEntry(metadata.url, optimization);
    } catch (error) {
      console.warn("Blog image optimization failed; using original upload", error);
    }
    return { ok: true, message: "圖片已上傳。", url: metadata.url };
  } catch {
    return { ok: false, message: "圖片上傳失敗，請確認格式與大小。" };
  }
}
