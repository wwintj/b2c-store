import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import { routing, type Locale } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";
import {
  getPublicSiteName,
  getPublicSiteUrl,
  resolvePublicSiteName
} from "@/lib/site-url";

export type HomepageSeoLocaleSettings = {
  title: string;
  focusKeyword: string;
  metaDescription: string;
  ogTitle: string;
  ogDescription: string;
  ogImageUrl: string;
};

export type HomepageSeoSettings = {
  locales: Record<Locale, HomepageSeoLocaleSettings>;
};

export type FaqSeoLocaleSettings = HomepageSeoLocaleSettings;

export type FaqSeoSettings = {
  locales: Record<Locale, FaqSeoLocaleSettings>;
};

export type SeoSettings = {
  enabled: boolean;
  siteUrl: string;
  defaultTitle: string;
  defaultDescription: string;
  defaultOgImage: string;
  indexingEnabled: boolean;
  home: HomepageSeoSettings;
  faq: FaqSeoSettings;
  sitemap: {
    enabled: boolean;
    includeHome: boolean;
    includeProducts: boolean;
    includeProductDetails: boolean;
    includeBlog: boolean;
    includeBlogPosts: boolean;
    includeAbout: boolean;
    includeContact: boolean;
    includeFaq: boolean;
    revalidateSeconds: number;
  };
  robots: {
    enabled: boolean;
    includeSitemap: boolean;
    disallowPaths: string[];
    allowPaths: string[];
  };
  noindex: {
    paths: string[];
    extraPaths: string[];
  };
};

const defaultDisallowPaths = ["/admin/", "/account/", "/cart", "/checkout/", "/api/", "/login", "/register"];
const defaultAllowPaths = ["/", "/products", "/blog", "/about-us", "/contact-us", "/faq"];
const defaultNoindexPaths = ["/admin", "/account", "/cart", "/checkout", "/login", "/register", "/api"];

function createEmptyHomepageSeoLocaleSettings(): HomepageSeoLocaleSettings {
  return {
    title: "",
    focusKeyword: "",
    metaDescription: "",
    ogTitle: "",
    ogDescription: "",
    ogImageUrl: ""
  };
}

function createDefaultHomepageSeoSettings(): HomepageSeoSettings {
  return {
    locales: Object.fromEntries(
      routing.locales.map((locale) => [locale, createEmptyHomepageSeoLocaleSettings()])
    ) as Record<Locale, HomepageSeoLocaleSettings>
  };
}

function createDefaultFaqSeoSettings(): FaqSeoSettings {
  return {
    locales: Object.fromEntries(
      routing.locales.map((locale) => [locale, createEmptyHomepageSeoLocaleSettings()])
    ) as Record<Locale, FaqSeoLocaleSettings>
  };
}

export const defaultSeoSettings: SeoSettings = {
  enabled: true,
  siteUrl: getPublicSiteUrl(),
  defaultTitle: "",
  defaultDescription: "",
  defaultOgImage: "",
  indexingEnabled: true,
  home: createDefaultHomepageSeoSettings(),
  faq: createDefaultFaqSeoSettings(),
  sitemap: {
    enabled: true,
    includeHome: true,
    includeProducts: true,
    includeProductDetails: true,
    includeBlog: true,
    includeBlogPosts: true,
    includeAbout: true,
    includeContact: true,
    includeFaq: true,
    revalidateSeconds: 3600
  },
  robots: {
    enabled: true,
    includeSitemap: true,
    disallowPaths: defaultDisallowPaths,
    allowPaths: defaultAllowPaths
  },
  noindex: {
    paths: defaultNoindexPaths,
    extraPaths: []
  }
};

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function readBoolean(record: Record<string, unknown>, key: string, fallback: boolean) {
  return typeof record[key] === "boolean" ? Boolean(record[key]) : fallback;
}

function readPositiveInteger(value: unknown, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function readStringList(value: unknown, fallback: string[]) {
  if (!Array.isArray(value)) return fallback;

  const items = value
    .map((item) => readString(item))
    .filter(Boolean);

  return items.length ? items : fallback;
}

export function normalizeSiteUrl(value?: string | null) {
  const url = readString(value);
  if (!url) return "";

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
    return `${parsed.origin}${parsed.pathname === "/" ? "" : parsed.pathname}`.replace(/\/+$/, "");
  } catch {
    return "";
  }
}

function normalizeHomepageSeoLocale(value: unknown): HomepageSeoLocaleSettings {
  const record = value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

  return {
    title: readString(record.title),
    focusKeyword: readString(record.focusKeyword),
    metaDescription: readString(record.metaDescription),
    ogTitle: readString(record.ogTitle),
    ogDescription: readString(record.ogDescription),
    ogImageUrl: readString(record.ogImageUrl)
  };
}

export function normalizeSeoSettings(value: Prisma.JsonValue | undefined): SeoSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return defaultSeoSettings;
  }

  const record = value as Record<string, unknown>;
  const sitemap = record.sitemap && typeof record.sitemap === "object" && !Array.isArray(record.sitemap)
    ? (record.sitemap as Record<string, unknown>)
    : {};
  const robots = record.robots && typeof record.robots === "object" && !Array.isArray(record.robots)
    ? (record.robots as Record<string, unknown>)
    : {};
  const noindex = record.noindex && typeof record.noindex === "object" && !Array.isArray(record.noindex)
    ? (record.noindex as Record<string, unknown>)
    : {};
  const home = record.home && typeof record.home === "object" && !Array.isArray(record.home)
    ? (record.home as Record<string, unknown>)
    : {};
  const homeLocales = home.locales && typeof home.locales === "object" && !Array.isArray(home.locales)
    ? (home.locales as Record<string, unknown>)
    : {};
  const faq = record.faq && typeof record.faq === "object" && !Array.isArray(record.faq)
    ? (record.faq as Record<string, unknown>)
    : {};
  const faqLocales = faq.locales && typeof faq.locales === "object" && !Array.isArray(faq.locales)
    ? (faq.locales as Record<string, unknown>)
    : {};

  return {
    enabled: readBoolean(record, "enabled", defaultSeoSettings.enabled),
    siteUrl: normalizeSiteUrl(readString(record.siteUrl)) || defaultSeoSettings.siteUrl,
    defaultTitle: readString(record.defaultTitle) || defaultSeoSettings.defaultTitle,
    defaultDescription: readString(record.defaultDescription) || defaultSeoSettings.defaultDescription,
    defaultOgImage: readString(record.defaultOgImage),
    indexingEnabled: readBoolean(record, "indexingEnabled", defaultSeoSettings.indexingEnabled),
    home: {
      locales: Object.fromEntries(
        routing.locales.map((locale) => [locale, normalizeHomepageSeoLocale(homeLocales[locale])])
      ) as Record<Locale, HomepageSeoLocaleSettings>
    },
    faq: {
      locales: Object.fromEntries(
        routing.locales.map((locale) => [locale, normalizeHomepageSeoLocale(faqLocales[locale])])
      ) as Record<Locale, FaqSeoLocaleSettings>
    },
    sitemap: {
      enabled: readBoolean(sitemap, "enabled", defaultSeoSettings.sitemap.enabled),
      includeHome: readBoolean(sitemap, "includeHome", defaultSeoSettings.sitemap.includeHome),
      includeProducts: readBoolean(sitemap, "includeProducts", defaultSeoSettings.sitemap.includeProducts),
      includeProductDetails: readBoolean(sitemap, "includeProductDetails", defaultSeoSettings.sitemap.includeProductDetails),
      includeBlog: readBoolean(sitemap, "includeBlog", defaultSeoSettings.sitemap.includeBlog),
      includeBlogPosts: readBoolean(sitemap, "includeBlogPosts", defaultSeoSettings.sitemap.includeBlogPosts),
      includeAbout: readBoolean(sitemap, "includeAbout", defaultSeoSettings.sitemap.includeAbout),
      includeContact: readBoolean(sitemap, "includeContact", defaultSeoSettings.sitemap.includeContact),
      includeFaq: readBoolean(sitemap, "includeFaq", defaultSeoSettings.sitemap.includeFaq),
      revalidateSeconds: readPositiveInteger(sitemap.revalidateSeconds, defaultSeoSettings.sitemap.revalidateSeconds)
    },
    robots: {
      enabled: readBoolean(robots, "enabled", defaultSeoSettings.robots.enabled),
      includeSitemap: readBoolean(robots, "includeSitemap", defaultSeoSettings.robots.includeSitemap),
      disallowPaths: readStringList(robots.disallowPaths, defaultSeoSettings.robots.disallowPaths),
      allowPaths: readStringList(robots.allowPaths, defaultSeoSettings.robots.allowPaths)
    },
    noindex: {
      paths: readStringList(noindex.paths, defaultSeoSettings.noindex.paths),
      extraPaths: readStringList(noindex.extraPaths, defaultSeoSettings.noindex.extraPaths)
    }
  };
}

export type LegacyHomepageSeoSettings = {
  title?: string | null;
  description?: string | null;
  focusKeyword?: string | null;
};

export type ResolvedHomepageSeo = {
  title: string;
  focusKeyword: string;
  metaDescription: string;
  ogTitle: string;
  ogDescription: string;
  ogImageUrl: string;
};

export type ResolvedFaqSeo = ResolvedHomepageSeo;

function firstText(...values: Array<string | null | undefined>) {
  return values.map((value) => readString(value)).find(Boolean) || "";
}

export function resolveHomepageSeo(
  settings: SeoSettings,
  legacy: LegacyHomepageSeoSettings | undefined,
  locale: Locale
): ResolvedHomepageSeo {
  const current = settings.home.locales[locale];
  const english = settings.home.locales.en;
  const title = firstText(current.title, english.title, legacy?.title, settings.defaultTitle);
  const metaDescription = firstText(
    current.metaDescription,
    english.metaDescription,
    legacy?.description,
    settings.defaultDescription
  );

  return {
    title,
    focusKeyword: firstText(current.focusKeyword, english.focusKeyword, legacy?.focusKeyword),
    metaDescription,
    ogTitle: firstText(
      current.ogTitle,
      current.title,
      english.ogTitle,
      english.title,
      legacy?.title,
      settings.defaultTitle
    ),
    ogDescription: firstText(
      current.ogDescription,
      current.metaDescription,
      english.ogDescription,
      english.metaDescription,
      legacy?.description,
      settings.defaultDescription
    ),
    ogImageUrl: firstText(current.ogImageUrl, english.ogImageUrl, settings.defaultOgImage)
  };
}

export function mergeHomepageSeoSettings(
  current: SeoSettings,
  locales: Record<Locale, HomepageSeoLocaleSettings>
): SeoSettings {
  return {
    ...current,
    home: { locales }
  };
}

export function mergeFaqSeoSettings(
  current: SeoSettings,
  locales: Record<Locale, FaqSeoLocaleSettings>
): SeoSettings {
  return {
    ...current,
    faq: { locales }
  };
}

export function resolveFaqSeo(
  settings: SeoSettings,
  locale: Locale,
  fallback: { title: string; description: string }
): ResolvedFaqSeo {
  const current = settings.faq.locales[locale];
  const english = settings.faq.locales.en;
  const title = firstText(current.title, english.title, fallback.title, settings.defaultTitle);
  const metaDescription = firstText(
    current.metaDescription,
    english.metaDescription,
    fallback.description,
    settings.defaultDescription
  );
  return {
    title,
    focusKeyword: firstText(current.focusKeyword, english.focusKeyword),
    metaDescription,
    ogTitle: firstText(
      current.ogTitle,
      current.title,
      english.ogTitle,
      english.title,
      fallback.title,
      settings.defaultTitle
    ),
    ogDescription: firstText(
      current.ogDescription,
      current.metaDescription,
      english.ogDescription,
      english.metaDescription,
      fallback.description,
      settings.defaultDescription
    ),
    ogImageUrl: firstText(current.ogImageUrl, english.ogImageUrl, settings.defaultOgImage)
  };
}

export async function getSeoSettings() {
  noStore();

  try {
    const [setting, frontendSiteNameSetting] = await Promise.all([
      prisma.systemSetting.findUnique({
        where: { key: "seo.settings" }
      }),
      prisma.systemSetting.findUnique({
        where: { key: "frontend_site_name" },
        select: { value: true }
      })
    ]);
    const settings = normalizeSeoSettings(setting?.value);
    const configuredSiteName =
      typeof frontendSiteNameSetting?.value === "string"
        ? frontendSiteNameSetting.value
        : "";

    return {
      ...settings,
      defaultTitle:
        settings.defaultTitle || resolvePublicSiteName(configuredSiteName)
    };
  } catch {
    return {
      ...defaultSeoSettings,
      defaultTitle: getPublicSiteName()
    };
  }
}

export function splitPathList(value: string) {
  return value
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function joinPathList(value: string[]) {
  return value.join("\n");
}

export function shouldNoindexPath(pathname: string, settings: SeoSettings) {
  const normalized = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const paths = [...settings.noindex.paths, ...settings.noindex.extraPaths];

  return paths.some((path) => {
    const value = path.endsWith("/") ? path.slice(0, -1) : path;
    return normalized === value || normalized.startsWith(`${value}/`);
  });
}
