import type { MetadataRoute } from "next";
import type { Locale } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";
import {
  buildAlternateLanguages,
  buildLocalizedPath,
  buildSitemapAlternates,
  getDefaultLocale,
  getSupportedLocales
} from "@/lib/seo/alternate-languages";
import { getPublishedPolicySitemapPages } from "@/lib/content/policies";
import { absoluteUrl } from "@/lib/seo/metadata";
import { getSeoSettings } from "@/lib/seo/seo-settings";
import { getUrlLifecycleSettings } from "@/lib/seo/url-lifecycle-settings";
import { normalizeLifecyclePath } from "@/lib/seo/url-lifecycle-types";
import { getAboutLocalizedPaths, getAboutPageSettings } from "@/lib/settings/about-settings";

export const dynamic = "force-dynamic";

function entry(
  path: string,
  siteUrl: string,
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
    alternates: buildSitemapAlternates(path, siteUrl)
  };
}

function localizedEntries(
  path: string,
  siteUrl: string,
  options: {
    lastModified?: Date;
    changeFrequency?: MetadataRoute.Sitemap[number]["changeFrequency"];
    priority?: number;
  } = {}
) {
  return getSupportedLocales().map((locale) =>
    entry(buildLocalizedPath(path, locale as Locale), siteUrl, options)
  );
}

function blogCategoryEntries(category: {
  updatedAt: Date;
  translations: Array<{ locale: string; slug: string; updatedAt: Date }>;
}, siteUrl: string): MetadataRoute.Sitemap {
  const supportedLocales = getSupportedLocales();
  const translations = category.translations.filter((translation) => supportedLocales.includes(translation.locale as Locale));
  const defaultTranslation = translations.find((translation) => translation.locale === getDefaultLocale()) || translations.find((translation) => translation.locale === "en") || translations.find((translation) => translation.locale === "zh") || translations[0];
  const languages = Object.fromEntries(translations.map((translation) => [
    translation.locale,
    absoluteUrl(buildLocalizedPath(`/blog/category/${translation.slug}`, translation.locale as Locale), siteUrl)
  ]).filter((item): item is [string, string] => Boolean(item[1])));
  if (defaultTranslation) {
    languages["x-default"] = absoluteUrl(buildLocalizedPath(`/blog/category/${defaultTranslation.slug}`, getDefaultLocale()), siteUrl) || siteUrl;
  }

  return translations.map((translation) => ({
    url: absoluteUrl(buildLocalizedPath(`/blog/category/${translation.slug}`, translation.locale as Locale), siteUrl) || siteUrl,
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
}, siteUrl: string): MetadataRoute.Sitemap {
  const supportedLocales = getSupportedLocales();
  const translations = post.translations.filter((translation) => supportedLocales.includes(translation.locale as Locale));
  const fallbackTranslation =
    translations.find((translation) => translation.locale === getDefaultLocale()) ||
    translations.find((translation) => translation.locale === "en") ||
    translations.find((translation) => translation.locale === "zh") ||
    translations[0];
  const pathFor = (locale: Locale) => {
    const translation =
      translations.find((item) => item.locale === locale) ||
      fallbackTranslation;
    return `/blog/${translation?.slug || post.slug}`;
  };
  const languages = Object.fromEntries(supportedLocales.map((locale) => [
    locale,
    absoluteUrl(buildLocalizedPath(pathFor(locale as Locale), locale as Locale), siteUrl)
  ]).filter((item): item is [string, string] => Boolean(item[1])));
  languages["x-default"] = absoluteUrl(buildLocalizedPath(pathFor(getDefaultLocale()), getDefaultLocale()), siteUrl) || siteUrl;

  return supportedLocales.map((locale) => {
    const translation = translations.find((item) => item.locale === locale) || fallbackTranslation;
    return {
      url: absoluteUrl(buildLocalizedPath(pathFor(locale as Locale), locale as Locale), siteUrl) || siteUrl,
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
  const [settings, aboutSettings, lifecycleSettings] = await Promise.all([
    getSeoSettings(),
    getAboutPageSettings(),
    getUrlLifecycleSettings()
  ]);
  const siteUrl = settings.siteUrl;
  const lifecycleSourcePaths = new Set(
    lifecycleSettings.rules
      .filter((rule) => rule.enabled)
      .map((rule) => rule.sourcePath)
  );
  const baseEntries: MetadataRoute.Sitemap = [];
  if (!settings.sitemap.enabled) {
    return filterLifecycleSourcePaths(localizedEntries("/", siteUrl, { changeFrequency: "daily", priority: 1 }), lifecycleSourcePaths);
  }
  if (settings.sitemap.includeHome) baseEntries.push(...localizedEntries("/", siteUrl, { changeFrequency: "daily", priority: 1 }));
  if (settings.sitemap.includeProducts) baseEntries.push(...localizedEntries("/products", siteUrl, { changeFrequency: "daily", priority: 0.9 }));
  if (settings.sitemap.includeBlog) baseEntries.push(...localizedEntries("/blog", siteUrl, { changeFrequency: "weekly", priority: 0.8 }));
  if (settings.sitemap.includeAbout) {
    const aboutPaths = getAboutLocalizedPaths(aboutSettings);
    const languages = buildAlternateLanguages("/about-us", siteUrl, aboutPaths);
    baseEntries.push(...getSupportedLocales().map((locale) => ({
      url: absoluteUrl(buildLocalizedPath(aboutPaths[locale as Locale], locale as Locale), siteUrl) || siteUrl,
      lastModified: new Date(),
      changeFrequency: "monthly" as const,
      priority: 0.6,
      alternates: languages ? { languages } : undefined
    })));
  }
  baseEntries.push(...localizedEntries("/faq", siteUrl, { changeFrequency: "weekly", priority: 0.7 }));
  const policyPages = await getPublishedPolicySitemapPages();
  baseEntries.push(
    ...policyPages.flatMap((page) =>
      localizedEntries(`/${page.key}`, siteUrl, {
        lastModified: page.updatedAt,
        changeFrequency: "yearly",
        priority: 0.4
      })
    )
  );
  if (settings.sitemap.includeContact) baseEntries.push(...localizedEntries("/contact-us", siteUrl, { changeFrequency: "monthly", priority: 0.6 }));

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
        localizedEntries(`/products/${product.slug}`, siteUrl, {
          lastModified: product.updatedAt,
          changeFrequency: "weekly",
          priority: 0.8
        })
      ) : []),
      ...(settings.sitemap.includeBlogPosts ? posts.flatMap((post) => blogPostEntries(post, siteUrl)) : []),
      ...(settings.sitemap.includeBlog ? blogCategories.flatMap((category) => blogCategoryEntries(category, siteUrl)) : [])
    ], lifecycleSourcePaths);
  } catch {
    return filterLifecycleSourcePaths(baseEntries, lifecycleSourcePaths);
  }
}
