import type { MetadataRoute } from "next";
import type { Locale } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";
import {
  buildLocalizedPath,
  buildSitemapAlternates,
  getSupportedLocales
} from "@/lib/seo/alternate-languages";
import { getPublishedPolicySitemapPages } from "@/lib/content/policies";
import { absoluteUrl } from "@/lib/seo/metadata";
import { getSeoSettings } from "@/lib/seo/seo-settings";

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

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const settings = await getSeoSettings();
  const siteUrl = settings.siteUrl;
  const baseEntries: MetadataRoute.Sitemap = [];
  if (!settings.sitemap.enabled) {
    return localizedEntries("/", siteUrl, { changeFrequency: "daily", priority: 1 });
  }
  if (settings.sitemap.includeHome) baseEntries.push(...localizedEntries("/", siteUrl, { changeFrequency: "daily", priority: 1 }));
  if (settings.sitemap.includeProducts) baseEntries.push(...localizedEntries("/products", siteUrl, { changeFrequency: "daily", priority: 0.9 }));
  if (settings.sitemap.includeBlog) baseEntries.push(...localizedEntries("/blog", siteUrl, { changeFrequency: "weekly", priority: 0.8 }));
  if (settings.sitemap.includeAbout) baseEntries.push(...localizedEntries("/about-us", siteUrl, { changeFrequency: "monthly", priority: 0.6 }));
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
    const [products, posts] = await Promise.all([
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
      })
    ]);

    return [
      ...baseEntries,
      ...(settings.sitemap.includeProductDetails ? products.flatMap((product) =>
        localizedEntries(`/products/${product.slug}`, siteUrl, {
          lastModified: product.updatedAt,
          changeFrequency: "weekly",
          priority: 0.8
        })
      ) : []),
      ...(settings.sitemap.includeBlogPosts ? posts.flatMap((post) =>
        getSupportedLocales().map((locale) => {
          const translation =
            post.translations.find((item) => item.locale === locale) ||
            post.translations.find((item) => item.locale === "en") ||
            post.translations.find((item) => item.locale === "zh") ||
            post.translations[0];
          return entry(buildLocalizedPath(`/blog/${translation?.slug || post.slug}`, locale as Locale), siteUrl, {
            lastModified: translation?.updatedAt || post.updatedAt || post.publishedAt || undefined,
            changeFrequency: "monthly",
            priority: 0.7
          });
        })
      ) : [])
    ];
  } catch {
    return baseEntries;
  }
}
