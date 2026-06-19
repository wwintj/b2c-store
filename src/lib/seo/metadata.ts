import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { localePathFor } from "@/i18n/locale-detection";
import { stripHtml } from "@/lib/html-sanitize";
import { buildMetadataAlternates } from "@/lib/seo/alternate-languages";
import { getSeoSettings, normalizeSiteUrl } from "@/lib/seo/seo-settings";
import { getSiteSettings } from "@/lib/settings/site-settings";

const fallbackSiteName = "SSR China";
const fallbackDescription = "SSR China official online store.";

const localeMap: Record<Locale, string> = {
  zh: "zh_CN",
  en: "en_US",
  es: "es_ES",
  fr: "fr_FR",
  ru: "ru_RU",
  ar: "ar_SA"
};

export function getSiteUrl() {
  return (
    normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL) ||
    normalizeSiteUrl(process.env.APP_URL) ||
    "https://ssrchina.com"
  );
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

export async function getSeoSiteDefaults() {
  const [settings, seoSettings] = await Promise.all([getSiteSettings(), getSeoSettings()]);
  const siteName = settings.frontendSiteName || seoSettings.defaultTitle || fallbackSiteName;
  const description =
    seoSettings.defaultDescription ||
    settings.homeSeoSettings.description ||
    settings.footerSettings.description ||
    fallbackDescription;

  return {
    siteName,
    description: truncateSeoDescription(description),
    homeTitle: settings.homeSeoSettings.title || seoSettings.defaultTitle || siteName,
    defaultOgImage: seoSettings.defaultOgImage,
    siteUrl: seoSettings.siteUrl || getSiteUrl(),
    indexingEnabled: seoSettings.indexingEnabled
  };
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
  type = "website",
  noIndex = false
}: {
  locale?: Locale;
  path: string;
  title: string;
  description?: string;
  image?: string | null;
  keywords?: string[];
  openGraphTitle?: string;
  openGraphDescription?: string;
  type?: "website" | "article";
  noIndex?: boolean;
}): Promise<Metadata> {
  const defaults = await getSeoSiteDefaults();
  const alternates = buildMetadataAlternates(path, locale, defaults.siteUrl);
  const canonical = alternates.canonical;
  const pageTitle = titleWithSite(title || defaults.siteName, defaults.siteName);
  const pageDescription = truncateSeoDescription(description || defaults.description);
  const imageUrl = absoluteUrl(image || defaults.defaultOgImage, defaults.siteUrl);
  const shouldNoIndex = noIndex || !defaults.indexingEnabled;

  return {
    title: pageTitle,
    description: pageDescription,
    keywords,
    alternates,
    robots: shouldNoIndex ? { index: false, follow: false } : { index: true, follow: true },
    openGraph: {
      type,
      siteName: defaults.siteName,
      title: openGraphTitle || pageTitle,
      description: truncateSeoDescription(openGraphDescription || pageDescription),
      url: canonical,
      locale: localeMap[locale],
      images: imageUrl ? [{ url: imageUrl }] : undefined
    },
    twitter: {
      card: imageUrl ? "summary_large_image" : "summary",
      title: pageTitle,
      description: pageDescription,
      images: imageUrl ? [imageUrl] : undefined
    }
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
