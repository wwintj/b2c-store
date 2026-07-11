import type { MetadataRoute } from "next";
import type { Locale } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";
import {
  buildAlternateLanguages,
  buildLocalizedPath,
  buildSitemapAlternates,
  getDefaultLocale
} from "@/lib/seo/alternate-languages";
import { getPublishedPolicySitemapPages } from "@/lib/content/policies";
import { absoluteUrl } from "@/lib/seo/metadata";
import { getSeoSettings } from "@/lib/seo/seo-settings";
import { getUrlLifecycleSettings } from "@/lib/seo/url-lifecycle-settings";
import { normalizeLifecyclePath } from "@/lib/seo/url-lifecycle-types";
import { buildLocalizedBlogLifecyclePath } from "@/lib/seo/blog-url-lifecycle";
import { getAboutLocalizedPaths, getAboutPageSettings } from "@/lib/settings/about-settings";
import { getSiteLanguageSettings, type SiteLanguageSettings } from "@/lib/settings/site-language-settings";

export const dynamic = "force-dynamic";

function entry(
  path: string,
  siteUrl: string,
  languageSettings: SiteLanguageSettings,
  options: {
    lastModified?: Date;
    changeFrequency?: MetadataRoute.Sitemap[number]["changeFrequency"];
    priority?: number;
  } = {}
): MetadataRoute.Sitemap[number] {
  return {
    url: absoluteUrl(path, siteUrl) || path,
    lastModified: options.lastModified || new Date(),
    changeFrequency: options.changeFrequency || "weekly",
    priority: options.priority ?? 0.7,
    alternates: buildSitemapAlternates(path, siteUrl, languageSettings)
  };
}

function localizedEntries(
  path: string,
  siteUrl: string,
  languageSettings: SiteLanguageSettings,
  options: {
    lastModified?: Date;
    changeFrequency?: MetadataRoute.Sitemap[number]["changeFrequency"];
    priority?: number;
  } = {}
) {
  return languageSettings.enabledLocales.map((locale) =>
    entry(buildLocalizedPath(path, locale as Locale), siteUrl, languageSettings, options)
  );
}

function explicitLocalizedPath(path: string, locale: Locale) {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  const cleanPath = normalized === "/" ? "" : normalized;
  return `/${locale}${cleanPath}`;
}

function localizedBlogEntries(
  path: string,
  siteUrl: string,
  languageSettings: SiteLanguageSettings,
  options: {
    lastModified?: Date;
    changeFrequency?: MetadataRoute.Sitemap[number]["changeFrequency"];
    priority?: number;
  } = {}
) {
  const languages = Object.fromEntries(languageSettings.enabledLocales.map((locale) => [
    locale,
    absoluteUrl(explicitLocalizedPath(path, locale as Locale), siteUrl)
  ]).filter((item): item is [string, string] => Boolean(item[1])));
  languages["x-default"] = absoluteUrl(explicitLocalizedPath(path, languageSettings.defaultLocale), siteUrl) || siteUrl;

  return languageSettings.enabledLocales.map((locale) => ({
    url: absoluteUrl(explicitLocalizedPath(path, locale as Locale), siteUrl) || siteUrl,
    lastModified: options.lastModified || new Date(),
    changeFrequency: options.changeFrequency || "weekly",
    priority: options.priority ?? 0.7,
    alternates: { languages }
  }));
}

function blogCategoryEntries(category: {
  updatedAt: Date;
  translations: Array<{ locale: string; slug: string; updatedAt: Date }>;
}, siteUrl: string, languageSettings: SiteLanguageSettings): MetadataRoute.Sitemap {
  const supportedLocales = languageSettings.enabledLocales;
  const translations = category.translations.filter((translation) => supportedLocales.includes(translation.locale as Locale));
  const defaultTranslation = translations.find((translation) => translation.locale === languageSettings.defaultLocale) || translations.find((translation) => translation.locale === getDefaultLocale()) || translations.find((translation) => translation.locale === "en") || translations.find((translation) => translation.locale === "zh") || translations[0];
  const languages = Object.fromEntries(translations.map((translation) => [
    translation.locale,
    absoluteUrl(buildLocalizedBlogLifecyclePath(translation.locale as Locale, `category/${translation.slug}`), siteUrl)
  ]).filter((item): item is [string, string] => Boolean(item[1])));
  if (defaultTranslation) {
    languages["x-default"] = absoluteUrl(buildLocalizedBlogLifecyclePath(languageSettings.defaultLocale, `category/${defaultTranslation.slug}`), siteUrl) || siteUrl;
  }

  return translations.map((translation) => ({
    url: absoluteUrl(buildLocalizedBlogLifecyclePath(translation.locale as Locale, `category/${translation.slug}`), siteUrl) || siteUrl,
    lastModified: translation.updatedAt || category.updatedAt,
    changeFrequency: "weekly" as const,
    priority: 0.6,
    alternates: { languages }
  }));
}

function blogPostEntries(post: {
  slug: string;
  updatedAt: Date;
  publishedAt: Date | null;
  translations: Array<{ locale: string; slug: string; updatedAt: Date }>;
}, siteUrl: string, languageSettings: SiteLanguageSettings): MetadataRoute.Sitemap {
  const supportedLocales = languageSettings.enabledLocales;
  const translations = post.translations.filter((translation) => supportedLocales.includes(translation.locale as Locale));
  const fallbackTranslation =
    translations.find((translation) => translation.locale === languageSettings.defaultLocale) ||
    translations.find((translation) => translation.locale === getDefaultLocale()) ||
    translations.find((translation) => translation.locale === "en") ||
    translations.find((translation) => translation.locale === "zh") ||
    translations[0];
  const pathFor = (locale: Locale) => {
    const translation =
      translations.find((item) => item.locale === locale) ||
      fallbackTranslation;
    return buildLocalizedBlogLifecyclePath(locale, translation?.slug || post.slug);
  };
  const languages = Object.fromEntries(supportedLocales.map((locale) => [
    locale,
    absoluteUrl(pathFor(locale as Locale), siteUrl)
  ]).filter((item): item is [string, string] => Boolean(item[1])));
  languages["x-default"] = absoluteUrl(pathFor(languageSettings.defaultLocale), siteUrl) || siteUrl;

  return supportedLocales.map((locale) => {
    const translation = translations.find((item) => item.locale === locale) || fallbackTranslation;
    return {
      url: absoluteUrl(pathFor(locale as Locale), siteUrl) || siteUrl,
      lastModified: translation?.updatedAt || post.updatedAt || post.publishedAt || undefined,
      changeFrequency: "monthly" as const,
      priority: 0.7,
      alternates: { languages }
    };
  });
}

function filterLifecycleSourcePaths(entries: MetadataRoute.Sitemap, sourcePaths: Set<string>) {
  if (!sourcePaths.size) {
    return entries;
  }

  return entries.filter((item) => {
    try {
      return !sourcePaths.has(normalizeLifecyclePath(new URL(item.url).pathname));
    } catch {
      return !sourcePaths.has(normalizeLifecyclePath(item.url));
    }
  });
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [settings, aboutSettings, lifecycleSettings, languageSettings] = await Promise.all([
    getSeoSettings(),
    getAboutPageSettings(),
    getUrlLifecycleSettings(),
    getSiteLanguageSettings()
  ]);
  const siteUrl = settings.siteUrl;
  const lifecycleSourcePaths = new Set(
    lifecycleSettings.rules
      .filter((rule) => rule.enabled)
      .map((rule) => rule.sourcePath)
  );
  const baseEntries: MetadataRoute.Sitemap = [];
  if (!settings.sitemap.enabled) {
    return filterLifecycleSourcePaths(localizedEntries("/", siteUrl, languageSettings, { changeFrequency: "daily", priority: 1 }), lifecycleSourcePaths);
  }
  if (settings.sitemap.includeHome) baseEntries.push(...localizedEntries("/", siteUrl, languageSettings, { changeFrequency: "daily", priority: 1 }));
  if (settings.sitemap.includeProducts) baseEntries.push(...localizedEntries("/products", siteUrl, languageSettings, { changeFrequency: "daily", priority: 0.9 }));
  if (settings.sitemap.includeBlog) baseEntries.push(...localizedBlogEntries("/blog", siteUrl, languageSettings, { changeFrequency: "weekly", priority: 0.8 }));
  if (settings.sitemap.includeAbout) {
    const aboutPaths = getAboutLocalizedPaths(aboutSettings);
    const languages = buildAlternateLanguages("/about-us", siteUrl, aboutPaths, languageSettings);
    baseEntries.push(...languageSettings.enabledLocales.map((locale) => ({
      url: absoluteUrl(buildLocalizedPath(aboutPaths[locale as Locale], locale as Locale), siteUrl) || siteUrl,
      lastModified: new Date(),
      changeFrequency: "monthly" as const,
      priority: 0.6,
      alternates: languages ? { languages } : undefined
    })));
  }
  baseEntries.push(...localizedEntries("/faq", siteUrl, languageSettings, { changeFrequency: "weekly", priority: 0.7 }));
  const policyPages = await getPublishedPolicySitemapPages();
  baseEntries.push(
    ...policyPages.flatMap((page) =>
      localizedEntries(`/${page.key}`, siteUrl, languageSettings, {
        lastModified: page.updatedAt,
        changeFrequency: "yearly",
        priority: 0.4
      })
    )
  );
  if (settings.sitemap.includeContact) baseEntries.push(...localizedEntries("/contact-us", siteUrl, languageSettings, { changeFrequency: "monthly", priority: 0.6 }));

  try {
    const [products, posts, blogCategories] = await Promise.all([
      prisma.product.findMany({
        where: {
          status: "ACTIVE",
          deletedAt: null
        },
        select: {
          slug: true,
          updatedAt: true
        },
        orderBy: {
          updatedAt: "desc"
        }
      }),
      prisma.blogPost.findMany({
        where: {
          status: "published",
          publishedAt: {
            not: null
          }
        },
        select: {
          slug: true,
          updatedAt: true,
          publishedAt: true,
          translations: {
            select: { locale: true, slug: true, updatedAt: true }
          }
        },
        orderBy: [{ publishedAt: "desc" }, { updatedAt: "desc" }]
      }),
      prisma.blogCategory.findMany({
        where: { status: "active" },
        select: {
          updatedAt: true,
          translations: { select: { locale: true, slug: true, updatedAt: true } }
        },
        orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }]
      })
    ]);

    return filterLifecycleSourcePaths([
      ...baseEntries,
      ...(settings.sitemap.includeProductDetails ? products.flatMap((product) =>
        localizedEntries(`/products/${product.slug}`, siteUrl, languageSettings, {
          lastModified: product.updatedAt,
          changeFrequency: "weekly",
          priority: 0.8
        })
      ) : []),
      ...(settings.sitemap.includeBlogPosts ? posts.flatMap((post) => blogPostEntries(post, siteUrl, languageSettings)) : []),
      ...(settings.sitemap.includeBlog ? blogCategories.flatMap((category) => blogCategoryEntries(category, siteUrl, languageSettings)) : [])
    ], lifecycleSourcePaths);
  } catch {
    return filterLifecycleSourcePaths(baseEntries, lifecycleSourcePaths);
  }
}
