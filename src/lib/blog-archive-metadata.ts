import "server-only";

import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { getBlogCategoryArchive, getBlogTagArchive } from "@/lib/blog";
import { getBlogSeoForLocale, getBlogSettings } from "@/lib/blog-settings";
import { getDefaultLocale } from "@/lib/seo/alternate-languages";
import { absoluteUrl, buildNoIndexMetadata, buildPageMetadata, getSeoSiteDefaults } from "@/lib/seo/metadata";
import { getSiteLanguageSettings } from "@/lib/settings/site-language-settings";

export async function buildBlogArchiveMetadata(kind: "category" | "tag", slug: string, locale: Locale) {
  const [archive, blogSettings, siteDefaults, languageSettings] = await Promise.all([
    kind === "category" ? getBlogCategoryArchive(slug, locale) : getBlogTagArchive(slug, locale),
    getBlogSettings(),
    getSeoSiteDefaults(),
    getSiteLanguageSettings()
  ]);
  if (!archive) return buildNoIndexMetadata("Blog archive not found");
  const blogSeo = getBlogSeoForLocale(blogSettings, locale);
  const title = archive.seoTitle || archive.name;
  const description = archive.metaDescription || archive.description || blogSeo.metaDescription;

  const metadata = await buildPageMetadata({
    locale,
    path: `/blog/${kind}/${slug}`,
    title,
    description,
    image: blogSeo.ogImage,
    keywords: archive.focusKeyword ? [archive.focusKeyword] : undefined,
    openGraphTitle: title,
    openGraphDescription: description || undefined
  });
  const languages = Object.fromEntries(languageSettings.enabledLocales.flatMap((candidateLocale) => {
    const localizedSlug = archive.localizedSlugs[candidateLocale];
    if (!localizedSlug) return [];
    return [[candidateLocale, absoluteUrl(localePathFor(`/blog/${kind}/${localizedSlug}`, candidateLocale), siteDefaults.siteUrl) || siteDefaults.siteUrl]];
  }));
  const defaultLocale = languageSettings.defaultLocale || getDefaultLocale();
  const defaultSlug = archive.localizedSlugs[defaultLocale] || archive.localizedSlugs.en || archive.localizedSlugs.zh || archive.slug;
  languages["x-default"] = absoluteUrl(localePathFor(`/blog/${kind}/${defaultSlug}`, defaultLocale), siteDefaults.siteUrl) || siteDefaults.siteUrl;

  return {
    ...metadata,
    alternates: {
      canonical: absoluteUrl(localePathFor(`/blog/${kind}/${archive.slug}`, locale), siteDefaults.siteUrl),
      languages
    }
  };
}
