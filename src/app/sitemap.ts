import type { MetadataRoute } from "next";
import type { Locale } from "@/i18n/routing";
import { buildBlogPublicPath } from "@/lib/blog-public-path";
import { getPublishedPolicySitemapPages } from "@/lib/content/policies";
import { prisma } from "@/lib/prisma";
import {
  isProductLocaleIndexable,
  productLocalizedPath,
  withLegacyProductSeoFallback
} from "@/lib/product-localized-seo";
import {
  buildAlternateLanguages,
  buildLocalizedPath,
  seoHrefLangForLocale
} from "@/lib/seo/alternate-languages";
import { absoluteUrl } from "@/lib/seo/metadata";
import { getSeoSettings } from "@/lib/seo/seo-settings";
import {
  finalizeSitemapEntries,
  safeSitemapLastModified
} from "@/lib/seo/sitemap-policy";
import { getUrlLifecycleSettings } from "@/lib/seo/url-lifecycle-settings";
import {
  getAboutIndexableLocalizedPaths,
  getAboutPageSettings
} from "@/lib/settings/about-settings";
import {
  getSiteLanguageSettings,
  type SiteLanguageSettings
} from "@/lib/settings/site-language-settings";

export const dynamic = "force-dynamic";

type EntryOptions = {
  lastModified?: Date | null;
  changeFrequency?: MetadataRoute.Sitemap[number]["changeFrequency"];
  priority?: number;
  languages?: Record<string, string>;
};

function entry(path: string, siteUrl: string, options: EntryOptions = {}): MetadataRoute.Sitemap[number] {
  return {
    url: absoluteUrl(path, siteUrl) || path,
    lastModified: safeSitemapLastModified(options.lastModified),
    changeFrequency: options.changeFrequency || "weekly",
    priority: options.priority ?? 0.7,
    alternates: options.languages ? { languages: options.languages } : undefined
  };
}

function localizedEntries(
  path: string,
  siteUrl: string,
  languageSettings: SiteLanguageSettings,
  options: Omit<EntryOptions, "languages"> = {}
) {
  const languages = buildAlternateLanguages(path, siteUrl, undefined, languageSettings);
  return languageSettings.enabledLocales.map((locale) =>
    entry(buildLocalizedPath(path, locale), siteUrl, {
      ...options,
      languages
    })
  );
}

function buildLocalizedLanguages<T extends { locale: string; slug: string }>(
  translations: T[],
  languageSettings: SiteLanguageSettings,
  pathFor: (locale: Locale, slug: string) => string,
  siteUrl: string
) {
  const available = translations.filter((translation) =>
    languageSettings.enabledLocales.includes(translation.locale as Locale) &&
    translation.slug.trim()
  );
  const defaultTranslation =
    available.find((translation) => translation.locale === languageSettings.defaultLocale) ||
    available.find((translation) => translation.locale === "en") ||
    available[0];
  const languages = Object.fromEntries(
    available.flatMap((translation) => {
      const locale = translation.locale as Locale;
      const url = absoluteUrl(pathFor(locale, translation.slug), siteUrl);
      return url ? [[seoHrefLangForLocale(locale), url]] : [];
    })
  ) as Record<string, string>;

  if (defaultTranslation) {
    languages["x-default"] =
      absoluteUrl(
        pathFor(defaultTranslation.locale as Locale, defaultTranslation.slug),
        siteUrl
      ) || siteUrl;
  }
  return { available: available as T[], languages };
}

function localizedBlogEntries(siteUrl: string, languageSettings: SiteLanguageSettings) {
  const paths = Object.fromEntries(
    languageSettings.enabledLocales.map((locale) => [
      locale,
      buildBlogPublicPath(locale)
    ])
  ) as Record<Locale, string>;
  const languages = buildAlternateLanguages("/blog", siteUrl, paths, languageSettings);
  return languageSettings.enabledLocales.map((locale) =>
    entry(paths[locale], siteUrl, {
      changeFrequency: "weekly",
      priority: 0.8,
      languages
    })
  );
}

function blogArchiveEntries(
  archive: {
    updatedAt: Date;
    translations: Array<{ locale: string; name: string; slug: string; updatedAt: Date }>;
  },
  kind: "category" | "tag",
  siteUrl: string,
  languageSettings: SiteLanguageSettings
) {
  const translations = archive.translations.filter((translation) => translation.name.trim());
  const { available, languages } = buildLocalizedLanguages(
    translations,
    languageSettings,
    (locale, slug) => buildBlogPublicPath(locale, `${kind}/${slug}`),
    siteUrl
  );
  return available.map((translation) =>
    entry(
      buildBlogPublicPath(translation.locale as Locale, `${kind}/${translation.slug}`),
      siteUrl,
      {
        lastModified: translation.updatedAt || archive.updatedAt,
        changeFrequency: "weekly",
        priority: 0.6,
        languages
      }
    )
  );
}

function productCategoryEntries(
  category: {
    updatedAt: Date;
    translations: Array<{ locale: string; name: string; slug: string; updatedAt: Date }>;
  },
  siteUrl: string,
  languageSettings: SiteLanguageSettings
) {
  const translations = category.translations.filter((translation) => translation.name.trim());
  const { available, languages } = buildLocalizedLanguages(
    translations,
    languageSettings,
    (locale, slug) => buildLocalizedPath(`/products/category/${slug}`, locale),
    siteUrl
  );
  return available.map((translation) =>
    entry(
      buildLocalizedPath(`/products/category/${translation.slug}`, translation.locale as Locale),
      siteUrl,
      {
        lastModified: translation.updatedAt || category.updatedAt,
        changeFrequency: "weekly",
        priority: 0.7,
        languages
      }
    )
  );
}

function blogPostEntries(
  post: {
    updatedAt: Date;
    publishedAt: Date | null;
    translations: Array<{
      locale: string;
      title: string;
      slug: string;
      content: string;
      updatedAt: Date;
    }>;
  },
  siteUrl: string,
  languageSettings: SiteLanguageSettings
) {
  const translations = post.translations.filter((translation) =>
    translation.title.trim() && translation.content.trim()
  );
  const { available, languages } = buildLocalizedLanguages(
    translations,
    languageSettings,
    (locale, slug) => buildBlogPublicPath(locale, slug),
    siteUrl
  );
  return available.map((translation) =>
    entry(buildBlogPublicPath(translation.locale as Locale, translation.slug), siteUrl, {
      lastModified: translation.updatedAt || post.updatedAt || post.publishedAt,
      changeFrequency: "monthly",
      priority: 0.7,
      languages
    })
  );
}

function productEntries(
  product: {
    updatedAt: Date;
    metadata: unknown;
    translations: Array<{
      locale: string;
      name: string;
      slug: string;
      shortDescription: string | null;
      description: string | null;
      seoTitle: string | null;
      metaDescription: string | null;
      focusKeyword: string | null;
      seoTags: unknown;
      updatedAt: Date;
    }>;
  },
  siteUrl: string,
  languageSettings: SiteLanguageSettings
) {
  const translations = product.translations
    .map((translation) =>
      withLegacyProductSeoFallback(
        { ...translation, locale: translation.locale as Locale },
        product.metadata
      )
    )
    .filter((translation) =>
      languageSettings.enabledLocales.includes(translation.locale) &&
      isProductLocaleIndexable(translation)
    );
  const { available, languages } = buildLocalizedLanguages(
    translations,
    languageSettings,
    (locale, slug) => buildLocalizedPath(productLocalizedPath(slug), locale),
    siteUrl
  );
  return available.map((translation) =>
    entry(
      buildLocalizedPath(productLocalizedPath(translation.slug), translation.locale as Locale),
      siteUrl,
      {
        lastModified: translation.updatedAt || product.updatedAt,
        changeFrequency: "weekly",
        priority: 0.8,
        languages
      }
    )
  );
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [settings, aboutSettings, lifecycleSettings, languageSettings] = await Promise.all([
    getSeoSettings(),
    getAboutPageSettings(),
    getUrlLifecycleSettings(),
    getSiteLanguageSettings()
  ]);

  if (!settings.indexingEnabled || !settings.sitemap.enabled) {
    return [];
  }

  const siteUrl = settings.siteUrl;
  const lifecycleSourcePaths = new Set(
    lifecycleSettings.rules.filter((rule) => rule.enabled).map((rule) => rule.sourcePath)
  );
  const entries: MetadataRoute.Sitemap = [];

  if (settings.sitemap.includeHome) {
    entries.push(...localizedEntries("/", siteUrl, languageSettings, {
      changeFrequency: "daily",
      priority: 1
    }));
  }
  if (settings.sitemap.includeProducts) {
    entries.push(...localizedEntries("/products", siteUrl, languageSettings, {
      changeFrequency: "daily",
      priority: 0.9
    }));
  }
  if (settings.sitemap.includeBlog) {
    entries.push(...localizedBlogEntries(siteUrl, languageSettings));
  }
  if (settings.sitemap.includeAbout) {
    const paths = getAboutIndexableLocalizedPaths(aboutSettings);
    const languages = buildAlternateLanguages("/about-us", siteUrl, paths, languageSettings);
    for (const locale of languageSettings.enabledLocales) {
      const path = paths[locale];
      if (path) {
        entries.push(entry(buildLocalizedPath(path, locale), siteUrl, {
          changeFrequency: "monthly",
          priority: 0.6,
          languages
        }));
      }
    }
  }
  if (settings.sitemap.includeContact) {
    entries.push(...localizedEntries("/contact-us", siteUrl, languageSettings, {
      changeFrequency: "monthly",
      priority: 0.6
    }));
  }

  const policyPages = await getPublishedPolicySitemapPages();
  for (const page of policyPages) {
    const enabledLocales = languageSettings.enabledLocales.filter((locale) =>
      page.locales.includes(locale)
    );
    if (!enabledLocales.length) continue;
    const policyLanguageSettings = {
      ...languageSettings,
      enabledLocales,
      defaultLocale: enabledLocales.includes(languageSettings.defaultLocale)
        ? languageSettings.defaultLocale
        : enabledLocales[0]
    };
    entries.push(...localizedEntries(`/${page.key}`, siteUrl, policyLanguageSettings, {
      lastModified: page.updatedAt,
      changeFrequency: "yearly",
      priority: 0.4
    }));
  }

  try {
    const [products, categories, posts, blogCategories, blogTags, faqs] = await Promise.all([
      prisma.product.findMany({
        where: { status: "ACTIVE", deletedAt: null },
        select: {
          updatedAt: true,
          metadata: true,
          translations: {
            select: {
              locale: true,
              name: true,
              slug: true,
              shortDescription: true,
              description: true,
              seoTitle: true,
              metaDescription: true,
              focusKeyword: true,
              seoTags: true,
              updatedAt: true
            }
          }
        }
      }),
      prisma.category.findMany({
        where: { isActive: true },
        select: {
          updatedAt: true,
          translations: {
            select: { locale: true, name: true, slug: true, updatedAt: true }
          }
        }
      }),
      prisma.blogPost.findMany({
        where: { status: "published", publishedAt: { not: null } },
        select: {
          updatedAt: true,
          publishedAt: true,
          translations: {
            select: { locale: true, title: true, slug: true, content: true, updatedAt: true }
          }
        }
      }),
      prisma.blogCategory.findMany({
        where: {
          status: "active",
          posts: { some: { status: "published", publishedAt: { not: null } } }
        },
        select: {
          updatedAt: true,
          translations: {
            select: { locale: true, name: true, slug: true, updatedAt: true }
          }
        }
      }),
      prisma.blogTag.findMany({
        where: {
          status: "active",
          posts: {
            some: { post: { status: "published", publishedAt: { not: null } } }
          }
        },
        select: {
          updatedAt: true,
          translations: {
            select: { locale: true, name: true, slug: true, updatedAt: true }
          }
        }
      }),
      prisma.faqItem.findMany({
        where: { isPublished: true },
        select: {
          question: true,
          answer: true,
          updatedAt: true,
          translations: {
            select: { locale: true, question: true, answer: true, updatedAt: true }
          }
        }
      })
    ]);

    if (settings.sitemap.includeFaq) {
      const faqLocales = languageSettings.enabledLocales.filter((locale) =>
        faqs.some((faq) =>
          locale === "zh"
            ? Boolean(faq.question.trim() && faq.answer.trim())
            : faq.translations.some((translation) =>
                translation.locale === locale &&
                translation.question.trim() &&
                translation.answer.trim()
              )
        )
      );
      if (faqLocales.length) {
        const faqLanguageSettings = {
          ...languageSettings,
          enabledLocales: faqLocales,
          defaultLocale: faqLocales.includes(languageSettings.defaultLocale)
            ? languageSettings.defaultLocale
            : faqLocales[0]
        };
        const faqUpdatedAt = faqs.flatMap((faq) => [
          faq.updatedAt,
          ...faq.translations.map((translation) => translation.updatedAt)
        ]).sort((left, right) => right.getTime() - left.getTime())[0];
        entries.push(...localizedEntries("/faq", siteUrl, faqLanguageSettings, {
          lastModified: faqUpdatedAt,
          changeFrequency: "weekly",
          priority: 0.7
        }));
      }
    }

    if (settings.sitemap.includeProducts) {
      entries.push(...categories.flatMap((category) =>
        productCategoryEntries(category, siteUrl, languageSettings)
      ));
    }
    if (settings.sitemap.includeProductDetails) {
      entries.push(...products.flatMap((product) =>
        productEntries(product, siteUrl, languageSettings)
      ));
    }
    if (settings.sitemap.includeBlogPosts) {
      entries.push(...posts.flatMap((post) =>
        blogPostEntries(post, siteUrl, languageSettings)
      ));
    }
    if (settings.sitemap.includeBlog) {
      entries.push(
        ...blogCategories.flatMap((category) =>
          blogArchiveEntries(category, "category", siteUrl, languageSettings)
        ),
        ...blogTags.flatMap((tag) =>
          blogArchiveEntries(tag, "tag", siteUrl, languageSettings)
        )
      );
    }
  } catch {
    // Keep static routes available when a local build has no database connection.
  }

  return finalizeSitemapEntries(entries, settings, lifecycleSourcePaths);
}
