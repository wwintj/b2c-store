import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { localePathFor } from "@/i18n/locale-detection";
import { stripHtml } from "@/lib/html-sanitize";
import { buildMetadataAlternates } from "@/lib/seo/alternate-languages";
import { shouldNoindexSeoPath } from "@/lib/seo/indexing-policy";
import { getSeoSettings, type SeoSettings } from "@/lib/seo/seo-settings";
import {
  getLocalizedPublicSiteDescription,
  getPublicSiteDescription,
  getPublicSiteName,
  getPublicSiteUrl
} from "@/lib/site-url";
import { getSiteSettings } from "@/lib/settings/site-settings";
import { getSiteLanguageSettings } from "@/lib/settings/site-language-settings";

const localeMap: Record<Locale, string> = {
  zh: "zh_CN",
  en: "en_US",
  es: "es_ES",
  fr: "fr_FR",
  ru: "ru_RU",
  ar: "ar_SA"
};

export function getSiteUrl() {
  return getPublicSiteUrl();
}

export async function getConfiguredSiteUrl() {
  const settings = await getSeoSettings();
  return settings.siteUrl || getSiteUrl();
}

export function absoluteUrl(pathOrUrl?: string | null, siteUrl = getSiteUrl()) {
  if (!pathOrUrl) return undefined;
  if (pathOrUrl.startsWith("http://") || pathOrUrl.startsWith("https://")) {
    return pathOrUrl;
  }

  return `${siteUrl}${pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`}`;
}

export function getCanonicalUrl(pathname: string, locale: Locale = "zh", siteUrl = getSiteUrl()) {
  return absoluteUrl(localePathFor(pathname, locale), siteUrl) || siteUrl;
}

export function truncateSeoDescription(value: string, maxLength = 155) {
  const text = stripHtml(value).replace(/\s+/g, " ").trim();
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength - 1).trim()}…`;
}

function titleWithSite(title: string, siteName: string) {
  const cleanTitle = title.trim();
  return cleanTitle.includes(siteName) ? cleanTitle : `${cleanTitle} | ${siteName}`;
}

type SiteSettingsSnapshot = Awaited<ReturnType<typeof getSiteSettings>>;

export type SeoSiteDefaults = {
  siteName: string;
  description: string;
  hasConfiguredDescription: boolean;
  homeTitle: string;
  defaultOgImage: string;
  siteUrl: string;
  indexingEnabled: boolean;
  noindex: SeoSettings["noindex"];
};

export function resolveSeoSiteDefaults(
  settings: SiteSettingsSnapshot,
  seoSettings: SeoSettings
): SeoSiteDefaults {
  const siteName = settings.frontendSiteName || seoSettings.defaultTitle || getPublicSiteName();
  const configuredDescription =
    seoSettings.defaultDescription ||
    settings.homeSeoSettings.description ||
    settings.footerSettings.description;
  const description = configuredDescription || getPublicSiteDescription(siteName);

  return {
    siteName,
    description: truncateSeoDescription(description),
    hasConfiguredDescription: Boolean(configuredDescription),
    homeTitle: settings.homeSeoSettings.title || seoSettings.defaultTitle || siteName,
    defaultOgImage: seoSettings.defaultOgImage,
    siteUrl: seoSettings.siteUrl || getSiteUrl(),
    indexingEnabled: seoSettings.indexingEnabled,
    noindex: seoSettings.noindex
  };
}

export async function getSeoSiteDefaults() {
  const [settings, seoSettings] = await Promise.all([getSiteSettings(), getSeoSettings()]);
  return resolveSeoSiteDefaults(settings, seoSettings);
}

export async function buildPageMetadata({
  locale = "zh",
  path,
  title,
  description,
  image,
  keywords,
  openGraphTitle,
  openGraphDescription,
  openGraphImageAlt,
  twitterTitle,
  twitterDescription,
  twitterImage,
  localizedPaths,
  hrefLangByLocale,
  type = "website",
  noIndex = false,
  includeTwitterUrl = false,
  siteDefaults
}: {
  locale?: Locale;
  path: string;
  title: string;
  description?: string;
  image?: string | null;
  keywords?: string[];
  openGraphTitle?: string;
  openGraphDescription?: string;
  openGraphImageAlt?: string;
  twitterTitle?: string;
  twitterDescription?: string;
  twitterImage?: string | null;
  localizedPaths?: Partial<Record<Locale, string>>;
  hrefLangByLocale?: Partial<Record<Locale, string>>;
  type?: "website" | "article";
  noIndex?: boolean;
  includeTwitterUrl?: boolean;
  siteDefaults?: SeoSiteDefaults;
}): Promise<Metadata> {
  const [defaults, languageSettings] = await Promise.all([
    siteDefaults ? Promise.resolve(siteDefaults) : getSeoSiteDefaults(),
    getSiteLanguageSettings()
  ]);
  const alternates = buildMetadataAlternates(path, locale, defaults.siteUrl, localizedPaths, languageSettings, hrefLangByLocale);
  const canonical = alternates.canonical;
  const pageTitle = titleWithSite(title || defaults.siteName, defaults.siteName);
  const pageDescription = truncateSeoDescription(
    description ||
      (defaults.hasConfiguredDescription
        ? defaults.description
        : getLocalizedPublicSiteDescription(locale, defaults.siteName))
  );
  const imageUrl = absoluteUrl(image || defaults.defaultOgImage, defaults.siteUrl);
  const twitterImageUrl = absoluteUrl(twitterImage || image || defaults.defaultOgImage, defaults.siteUrl);
  const shouldNoIndex = noIndex || shouldNoindexSeoPath(path, defaults);
  const metadataAlternates = shouldNoIndex
    ? { canonical }
    : alternates;

  return {
    title: pageTitle,
    description: pageDescription,
    keywords,
    alternates: metadataAlternates,
    robots: shouldNoIndex ? { index: false, follow: false } : { index: true, follow: true },
    openGraph: {
      type,
      siteName: defaults.siteName,
      title: openGraphTitle || pageTitle,
      description: truncateSeoDescription(openGraphDescription || pageDescription),
      url: canonical,
      locale: localeMap[locale],
      images: imageUrl ? [{ url: imageUrl, alt: openGraphImageAlt || undefined }] : undefined
    },
    twitter: {
      card: twitterImageUrl ? "summary_large_image" : "summary",
      title: twitterTitle || openGraphTitle || pageTitle,
      description: truncateSeoDescription(twitterDescription || openGraphDescription || pageDescription),
      images: twitterImageUrl ? [twitterImageUrl] : undefined
    },
    other: includeTwitterUrl ? { "twitter:url": canonical } : undefined
  };
}

export function buildNoIndexMetadata(title = "No index"): Metadata {
  return {
    title,
    robots: {
      index: false,
      follow: false
    }
  };
}
