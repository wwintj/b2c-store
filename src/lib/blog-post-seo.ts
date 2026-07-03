import "server-only";

import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { routing } from "@/i18n/routing";
import { getBlogSettings } from "@/lib/blog-settings";
import type { BlogSettings } from "@/lib/blog-settings-types";
import { getPublishedBlogPostBySlug } from "@/lib/blog";
import { buildPageMetadata, getSeoSiteDefaults, truncateSeoDescription } from "@/lib/seo/metadata";

type PublishedBlogPost = NonNullable<Awaited<ReturnType<typeof getPublishedBlogPostBySlug>>>;
type SeoDefaults = Awaited<ReturnType<typeof getSeoSiteDefaults>>;

function uniqueKeywords(values: Array<string | null | undefined>) {
  return Array.from(new Set(values.map((value) => value?.trim()).filter((value): value is string => Boolean(value))));
}

export function getBlogPostLocalizedPaths(post: Pick<PublishedBlogPost, "slug" | "localizedSlugs">) {
  return Object.fromEntries(
    routing.locales.map((locale) => [
      locale,
      `/blog/${post.localizedSlugs?.[locale] || post.slug}`
    ])
  ) as Partial<Record<Locale, string>>;
}

export function getBlogPostSeoFields(
  post: PublishedBlogPost,
  blogSettings: BlogSettings,
  defaults: SeoDefaults
) {
  const title = post.seoTitle || post.title;
  const description = truncateSeoDescription(
    post.seoDescription || post.metaDescription || post.excerpt || post.content || defaults.description
  );
  const image = post.ogImageUrl || post.coverImageUrl || blogSettings.defaults.defaultCoverImage || defaults.defaultOgImage;
  const keywords = uniqueKeywords([post.focusKeyword, ...post.tags.map((tag) => tag.name)]);

  return {
    title,
    description,
    image,
    keywords,
    openGraphTitle: post.ogTitle || title,
    openGraphDescription: post.ogDescription || description,
    twitterTitle: post.ogTitle || title,
    twitterDescription: post.ogDescription || description,
    twitterImage: image,
    localizedPaths: getBlogPostLocalizedPaths(post)
  };
}

export async function buildBlogPostMetadata({
  slug,
  locale,
  fallbackTitle
}: {
  slug: string;
  locale: Locale;
  fallbackTitle: string;
}): Promise<Metadata> {
  const [post, defaults, blogSettings] = await Promise.all([
    getPublishedBlogPostBySlug(slug, locale),
    getSeoSiteDefaults(),
    getBlogSettings()
  ]);

  if (!post) {
    return buildPageMetadata({
      locale,
      path: `/blog/${slug}`,
      title: fallbackTitle,
      description: defaults.description
    });
  }

  const seo = getBlogPostSeoFields(post, blogSettings, defaults);
  return buildPageMetadata({
    locale,
    path: `/blog/${post.slug}`,
    title: seo.title,
    description: seo.description,
    image: seo.image,
    keywords: seo.keywords.length ? seo.keywords : undefined,
    openGraphTitle: seo.openGraphTitle,
    openGraphDescription: seo.openGraphDescription,
    twitterTitle: seo.twitterTitle,
    twitterDescription: seo.twitterDescription,
    twitterImage: seo.twitterImage,
    localizedPaths: seo.localizedPaths,
    type: "article"
  });
}
