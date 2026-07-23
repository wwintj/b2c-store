import "server-only";

import type { Locale } from "@/i18n/routing";
import { routing } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";
import { getMediaImageManifest } from "@/lib/media-image-manifest";
import { getOptimizedImageSrcSet, getOptimizedImageUrl, type ImageOptimization } from "@/lib/media-image-variants";

export const blogPostStatuses = ["draft", "published", "archived", "noindex_archived"] as const;
export const blogCategoryStatuses = ["active", "hidden"] as const;
export const blogTagStatuses = ["active", "hidden"] as const;
export type BlogPostStatus = (typeof blogPostStatuses)[number];
export type BlogCategoryStatus = (typeof blogCategoryStatuses)[number];
export type BlogTagStatus = (typeof blogTagStatuses)[number];

export const blogPostStatusLabels: Record<BlogPostStatus, string> = {
  draft: "草稿",
  published: "已發布",
  archived: "回收站",
  noindex_archived: "Noindex 归档"
};

export const blogCategoryStatusLabels: Record<BlogCategoryStatus, string> = {
  active: "启用",
  hidden: "隱藏"
};

export function isBlogPostStatus(value: string): value is BlogPostStatus {
  return blogPostStatuses.includes(value as BlogPostStatus);
}

export function isBlogCategoryStatus(value: string): value is BlogCategoryStatus {
  return blogCategoryStatuses.includes(value as BlogCategoryStatus);
}

export function isBlogTagStatus(value: string): value is BlogTagStatus {
  return blogTagStatuses.includes(value as BlogTagStatus);
}

export function normalizeBlogSlug(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9\s-]/g, "").replace(/\s+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
}

export function createBlogSlugFallback() {
  return `post-${Date.now()}`;
}

export function formatBlogDate(date: Date | null, locale = "zh") {
  if (!date) return "未發布";
  const localeMap: Record<string, string> = { zh: "zh-CN", en: "en-US", es: "es-ES", fr: "fr-FR", ru: "ru-RU", ar: "ar-SA" };
  return date.toLocaleDateString(localeMap[locale] ?? "zh-CN", { year: "numeric", month: "long", day: "numeric" });
}

export type BlogContentBlock =
  | { type: "paragraph"; text: string }
  | { type: "heading"; level: 2 | 3; text: string; id: string }
  | { type: "list"; items: string[] }
  | { type: "image"; alt: string; src: string };

const markdownImagePattern = /^!\[([^\]]*)\]\(([^)\s]+)\)$/;

function cleanBlogHeading(value: string) {
  return value.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/[*_~`#]/g, "").trim();
}

function createBlogHeadingId(value: string, fallback: string) {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/[\s_-]+/g, "-") || fallback;
}

export function renderBlogContentBlocks(content: string, fallbackImageAlt = "文章圖片"): BlogContentBlock[] {
  const headingCounts = new Map<string, number>();
  const normalizedContent = content.replace(/\r\n/g, "\n").replace(/^(#{2,3}\s+.+?)\s*#*\s*$/gm, "\n\n$1\n\n");
  return normalizedContent.split(/\n{2,}/).map((part) => part.trim()).filter(Boolean).map((part) => {
    const image = part.match(markdownImagePattern);
    if (image) return { type: "image", alt: image[1] || fallbackImageAlt, src: image[2] };
    if (part.startsWith("### ") || part.startsWith("## ")) {
      const level = part.startsWith("### ") ? 3 : 2;
      const text = cleanBlogHeading(part.slice(level + 1));
      const baseId = createBlogHeadingId(text, `heading-${headingCounts.size + 1}`);
      const count = (headingCounts.get(baseId) ?? 0) + 1;
      headingCounts.set(baseId, count);
      return { type: "heading", level, text, id: count === 1 ? baseId : `${baseId}-${count}` };
    }
    const lines = part.split("\n");
    if (lines.every((line) => line.trim().startsWith("- "))) {
      return { type: "list", items: lines.map((line) => line.trim().slice(2)) };
    }
    return { type: "paragraph", text: part };
  });
}

export function extractBlogTableOfContents(content: string, limit = 15) {
  return renderBlogContentBlocks(content)
    .filter((block): block is Extract<BlogContentBlock, { type: "heading" }> => block.type === "heading")
    .slice(0, limit)
    .map(({ level, text, id }) => ({ level, text, id }));
}

type Translation = {
  locale: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string;
  seoTitle: string | null;
  focusKeyword: string | null;
  metaDescription: string | null;
  ogTitle: string | null;
  ogDescription: string | null;
  ogImageUrl: string | null;
  updatedAt: Date;
};

function localeOrder(locale: Locale) {
  return Array.from(new Set([locale, "en", "zh", ...routing.locales]));
}

function pickTranslation<T extends { locale: string }>(translations: T[], locale: Locale) {
  for (const candidate of localeOrder(locale)) {
    const translation = translations.find((item) => item.locale === candidate);
    if (translation) return translation;
  }
  return translations[0] ?? null;
}

function pickTranslationField<T extends { locale: string }, K extends keyof T>(translations: T[], locale: Locale, field: K) {
  for (const candidate of localeOrder(locale)) {
    const value = translations.find((item) => item.locale === candidate)?.[field];
    if (typeof value === "string" && value.trim()) return value;
  }
  const fallback = translations.find((item) => typeof item[field] === "string" && String(item[field]).trim())?.[field];
  return typeof fallback === "string" ? fallback : null;
}

function pickTaxonomyBySlug<T extends { translations: Array<{ locale: string; slug: string }> }>(items: T[], slug: string, locale: Locale) {
  for (const candidateLocale of localeOrder(locale)) {
    const match = items.find((item) => item.translations.some((translation) => translation.locale === candidateLocale && translation.slug === slug));
    if (match) return match;
  }
  return items.find((item) => item.translations.some((translation) => translation.slug === slug)) ?? null;
}

function pickTaxonomySeo<T extends { locale: string; seoTitle: string | null; focusKeyword: string | null; metaDescription: string | null }>(translations: T[], locale: Locale) {
  const ordered = localeOrder(locale).map((candidate) => translations.find((item) => item.locale === candidate)).filter((item): item is T => Boolean(item));
  return {
    seoTitle: ordered.find((item) => item.seoTitle)?.seoTitle || null,
    focusKeyword: ordered.find((item) => item.focusKeyword)?.focusKeyword || null,
    metaDescription: ordered.find((item) => item.metaDescription)?.metaDescription || null
  };
}

function resolvePost(post: {
  id: string; slug: string; title: string; excerpt: string | null; content: string; categoryId: string | null;
  coverImageUrl: string | null; status: string; seoTitle: string | null; seoDescription: string | null;
  sortOrder: number; publishedAt: Date | null; createdAt: Date; updatedAt: Date;
  translations: Translation[];
  category: null | { status: string; translations: Array<{ locale: string; name: string; slug: string }> };
  tags: Array<{ tag: { id: string; status: string; translations: Array<{ locale: string; name: string; slug: string }> } }>;
}, locale: Locale, imageManifest: Record<string, ImageOptimization> = {}) {
  const translation = pickTranslation(post.translations, locale);
  const category = post.category?.status === "active" ? pickTranslation(post.category.translations, locale) : null;
  const tags = post.tags.flatMap(({ tag }) => {
    if (tag.status !== "active") return [];
    const resolved = pickTranslation(tag.translations, locale);
    return resolved ? [{ id: tag.id, name: resolved.name, slug: resolved.slug }] : [];
  });
  const coverOptimization = post.coverImageUrl ? imageManifest[post.coverImageUrl] : null;
  return {
    id: post.id,
    categoryId: post.category?.status === "active" ? post.categoryId : null,
    slug: translation?.slug || post.slug,
    title: translation?.title || post.title,
    excerpt: pickTranslationField(post.translations, locale, "excerpt") || post.excerpt,
    content: translation?.content || post.content,
    coverImageUrl: post.coverImageUrl,
    coverImageCardUrl: post.coverImageUrl ? getOptimizedImageUrl(post.coverImageUrl, coverOptimization, "card") : null,
    coverImageCoverUrl: post.coverImageUrl ? getOptimizedImageUrl(post.coverImageUrl, coverOptimization, "cover") : null,
    coverImageSrcSet: getOptimizedImageSrcSet(coverOptimization),
    status: post.status,
    sortOrder: post.sortOrder,
    seoTitle: pickTranslationField(post.translations, locale, "seoTitle") || post.seoTitle,
    focusKeyword: pickTranslationField(post.translations, locale, "focusKeyword"),
    metaDescription: pickTranslationField(post.translations, locale, "metaDescription") || post.seoDescription,
    seoDescription: pickTranslationField(post.translations, locale, "metaDescription") || post.seoDescription,
    ogTitle: pickTranslationField(post.translations, locale, "ogTitle"),
    ogDescription: pickTranslationField(post.translations, locale, "ogDescription"),
    ogImageUrl: pickTranslationField(post.translations, locale, "ogImageUrl"),
    categoryName: category?.name || null,
    categorySlug: category?.slug || null,
    localizedSlugs: Object.fromEntries(
      post.translations
        .filter((item) =>
          routing.locales.includes(item.locale as Locale) &&
          item.title.trim() &&
          item.content.trim() &&
          item.slug.trim()
        )
        .map((item) => [item.locale, item.slug])
    ) as Partial<Record<Locale, string>>,
    tags,
    publishedAt: post.publishedAt,
    createdAt: post.createdAt,
    updatedAt: translation?.updatedAt && translation.updatedAt > post.updatedAt ? translation.updatedAt : post.updatedAt
  };
}

const storefrontInclude = {
  translations: true,
  category: { include: { translations: true } },
  tags: { include: { tag: { include: { translations: true } } } }
} as const;

function blogSlugWhere(slug: string, locale: Locale) {
  return locale === "zh"
    ? { OR: [{ slug }, { translations: { some: { locale, slug } } }] }
    : { translations: { some: { locale, slug } } };
}

export async function getPublishedBlogPosts(locale: Locale = "zh") {
  const [posts, imageManifest] = await Promise.all([
    prisma.blogPost.findMany({
      where: { status: "published", publishedAt: { not: null } },
      include: storefrontInclude,
      orderBy: [{ sortOrder: "asc" }, { publishedAt: "desc" }, { createdAt: "desc" }]
    }),
    getMediaImageManifest()
  ]);
  return posts.map((post) => resolvePost(post, locale, imageManifest));
}

export async function getPublishedBlogFeedPosts(locale: Locale = "zh", limit = 20) {
  const posts = await prisma.blogPost.findMany({
    where: { status: "published", publishedAt: { not: null } },
    include: storefrontInclude,
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take: Math.min(100, Math.max(1, limit))
  });
  return posts.map((post) => resolvePost(post, locale));
}

export async function getPublishedBlogPostBySlug(slug: string, locale: Locale = "zh") {
  const [post, imageManifest] = await Promise.all([
    prisma.blogPost.findFirst({
      where: {
        status: "published",
        publishedAt: { not: null },
        ...blogSlugWhere(slug, locale)
      },
      include: storefrontInclude
    }),
    getMediaImageManifest()
  ]);
  return post ? resolvePost(post, locale, imageManifest) : null;
}

export async function getNoindexArchivedBlogPostBySlug(slug: string, locale: Locale = "zh") {
  const [post, imageManifest] = await Promise.all([
    prisma.blogPost.findFirst({
      where: {
        status: "noindex_archived",
        ...blogSlugWhere(slug, locale)
      },
      include: storefrontInclude
    }),
    getMediaImageManifest()
  ]);
  return post ? resolvePost(post, locale, imageManifest) : null;
}

export async function getRelatedPublishedBlogPosts({
  postId,
  categoryId,
  tagIds,
  locale = "zh",
  count = 3,
  showBySameTags = true,
  showBySameCategory = true
}: {
  postId: string;
  categoryId: string | null;
  tagIds: string[];
  locale?: Locale;
  count?: number;
  showBySameTags?: boolean;
  showBySameCategory?: boolean;
}) {
  const limit = Math.min(12, Math.max(1, count));
  const publishedWhere = { status: "published", publishedAt: { not: null }, id: { not: postId } } as const;
  const [tagMatches, categoryMatches, latestPosts] = await Promise.all([
    showBySameTags && tagIds.length
      ? prisma.blogPost.findMany({
          where: { ...publishedWhere, tags: { some: { tagId: { in: tagIds } } } },
          include: storefrontInclude,
          orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
          take: Math.max(limit * 6, 24)
        })
      : Promise.resolve([]),
    showBySameCategory && categoryId
      ? prisma.blogPost.findMany({
          where: { ...publishedWhere, categoryId },
          include: storefrontInclude,
          orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
          take: Math.max(limit * 3, 12)
        })
      : Promise.resolve([]),
    prisma.blogPost.findMany({
      where: publishedWhere,
      include: storefrontInclude,
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: Math.max(limit * 3, 12)
    })
  ]);

  const currentTagIds = new Set(tagIds);
  tagMatches.sort((left, right) => {
    const leftMatches = left.tags.filter(({ tag }) => tag.status === "active" && currentTagIds.has(tag.id)).length;
    const rightMatches = right.tags.filter(({ tag }) => tag.status === "active" && currentTagIds.has(tag.id)).length;
    return rightMatches - leftMatches || (right.publishedAt?.getTime() ?? 0) - (left.publishedAt?.getTime() ?? 0);
  });

  const selected = new Map<string, (typeof latestPosts)[number]>();
  for (const candidate of [...tagMatches, ...categoryMatches, ...latestPosts]) {
    if (!selected.has(candidate.id)) selected.set(candidate.id, candidate);
    if (selected.size >= limit) break;
  }
  const imageManifest = await getMediaImageManifest();
  return Array.from(selected.values()).map((post) => resolvePost(post, locale, imageManifest));
}

export async function getBlogCategoryArchive(slug: string, locale: Locale = "zh") {
  const categories = await prisma.blogCategory.findMany({
    where: { status: "active", translations: { some: { slug } } },
    include: { translations: true }
  });
  const category = pickTaxonomyBySlug(categories, slug, locale);
  if (!category) return null;
  const translation = pickTranslation(category.translations, locale);
  if (!translation) return null;
  const seo = pickTaxonomySeo(category.translations, locale);
  const [posts, imageManifest] = await Promise.all([
    prisma.blogPost.findMany({
      where: { categoryId: category.id, status: "published", publishedAt: { not: null } },
      include: storefrontInclude,
      orderBy: [{ sortOrder: "asc" }, { publishedAt: "desc" }, { createdAt: "desc" }]
    }),
    getMediaImageManifest()
  ]);
  return {
    id: category.id,
    name: translation.name,
    slug: translation.slug,
    description: pickTranslationField(category.translations, locale, "description"),
    ...seo,
    localizedSlugs: Object.fromEntries(category.translations.filter((item) => routing.locales.includes(item.locale as Locale)).map((item) => [item.locale, item.slug])) as Partial<Record<Locale, string>>,
    posts: posts.map((post) => resolvePost(post, locale, imageManifest))
  };
}

export async function getBlogTagArchive(slug: string, locale: Locale = "zh") {
  const tags = await prisma.blogTag.findMany({
    where: { status: "active", translations: { some: { slug } } },
    include: { translations: true }
  });
  const tag = pickTaxonomyBySlug(tags, slug, locale);
  if (!tag) return null;
  const translation = pickTranslation(tag.translations, locale);
  if (!translation) return null;
  const seo = pickTaxonomySeo(tag.translations, locale);
  const [posts, imageManifest] = await Promise.all([
    prisma.blogPost.findMany({
      where: { tags: { some: { tagId: tag.id } }, status: "published", publishedAt: { not: null } },
      include: storefrontInclude,
      orderBy: [{ sortOrder: "asc" }, { publishedAt: "desc" }, { createdAt: "desc" }]
    }),
    getMediaImageManifest()
  ]);
  return {
    id: tag.id,
    name: translation.name,
    slug: translation.slug,
    description: pickTranslationField(tag.translations, locale, "description"),
    ...seo,
    localizedSlugs: Object.fromEntries(tag.translations.filter((item) => routing.locales.includes(item.locale as Locale)).map((item) => [item.locale, item.slug])) as Partial<Record<Locale, string>>,
    posts: posts.map((post) => resolvePost(post, locale, imageManifest))
  };
}

export async function getBlogCategories(locale: Locale = "zh", activeOnly = false) {
  const categories = await prisma.blogCategory.findMany({
    where: activeOnly ? { status: "active" } : undefined,
    include: { translations: true, _count: { select: { posts: true } } },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }]
  });
  return categories.map((category) => ({
    ...category,
    translation: pickTranslation(category.translations, locale)
  }));
}

export async function getBlogTags(locale: Locale = "zh", activeOnly = false) {
  const tags = await prisma.blogTag.findMany({
    where: activeOnly ? { status: "active" } : undefined,
    include: { translations: true, _count: { select: { posts: true } } },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }]
  });
  return tags.map((tag) => ({ ...tag, translation: pickTranslation(tag.translations, locale) }));
}
