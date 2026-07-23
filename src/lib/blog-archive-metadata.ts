import "server-only";

import type { Locale } from "@/i18n/routing";
import { getBlogCategoryArchive, getBlogTagArchive } from "@/lib/blog";
import { buildBlogPublicPath } from "@/lib/blog-public-path";
import { getBlogSeoForLocale, getBlogSettings } from "@/lib/blog-settings";
import { buildNoIndexMetadata, buildPageMetadata } from "@/lib/seo/metadata";

export async function buildBlogArchiveMetadata(
  kind: "category" | "tag",
  slug: string,
  locale: Locale
) {
  const [archive, blogSettings] = await Promise.all([
    kind === "category" ? getBlogCategoryArchive(slug, locale) : getBlogTagArchive(slug, locale),
    getBlogSettings()
  ]);
  if (!archive) return buildNoIndexMetadata("Blog archive not found");

  const blogSeo = getBlogSeoForLocale(blogSettings, locale);
  const title = archive.seoTitle || archive.name;
  const description = archive.metaDescription || archive.description || blogSeo.metaDescription;
  const localizedPaths = Object.fromEntries(
    Object.entries(archive.localizedSlugs).flatMap(([candidateLocale, localizedSlug]) =>
      localizedSlug
        ? [[
            candidateLocale,
            buildBlogPublicPath(candidateLocale as Locale, `${kind}/${localizedSlug}`)
          ]]
        : []
    )
  ) as Partial<Record<Locale, string>>;

  return buildPageMetadata({
    locale,
    path: buildBlogPublicPath(locale, `${kind}/${archive.slug}`),
    title,
    description,
    image: blogSeo.ogImage,
    keywords: archive.focusKeyword ? [archive.focusKeyword] : undefined,
    openGraphTitle: title,
    openGraphDescription: description || undefined,
    localizedPaths,
    noIndex: archive.posts.length === 0
  });
}
