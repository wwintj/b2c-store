import type { MetadataRoute } from "next";
import { defaultPathLocale, localePathFor } from "@/i18n/locale-detection";
import { routing, type Locale } from "@/i18n/routing";

const privatePathPrefixes = [
  "/admin",
  "/account",
  "/api",
  "/cart",
  "/checkout",
  "/login",
  "/register",
  "/order-lookup"
];

export function getSupportedLocales() {
  return [...routing.locales];
}

export function getDefaultLocale() {
  return defaultPathLocale;
}

export function normalizeSeoPath(path: string) {
  const pathname = path.split("?")[0]?.split("#")[0] || "/";
  return pathname.startsWith("/") ? pathname : `/${pathname}`;
}

export function isPublicSeoPath(path: string) {
  const normalizedPath = normalizeSeoPath(path);
  return !privatePathPrefixes.some((prefix) => (
    normalizedPath === prefix || normalizedPath.startsWith(`${prefix}/`)
  ));
}

export function buildLocalizedPath(path: string, locale: Locale) {
  return localePathFor(normalizeSeoPath(path), locale);
}

function absoluteSeoUrl(pathOrUrl: string | undefined, siteUrl: string) {
  if (!pathOrUrl) return undefined;
  if (pathOrUrl.startsWith("http://") || pathOrUrl.startsWith("https://")) {
    return pathOrUrl;
  }

  return `${siteUrl}${pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`}`;
}

export function buildAlternateLanguages(path: string, siteUrl: string, localizedPaths?: Partial<Record<Locale, string>>) {
  const normalizedPath = normalizeSeoPath(path);
  if (!isPublicSeoPath(normalizedPath)) {
    return undefined;
  }

  const languages = Object.fromEntries(
    getSupportedLocales().map((locale) => [
      locale,
      absoluteSeoUrl(buildLocalizedPath(localizedPaths?.[locale] || normalizedPath, locale), siteUrl)
    ])
  ) as Record<string, string>;

  languages["x-default"] =
    absoluteSeoUrl(buildLocalizedPath(localizedPaths?.[getDefaultLocale()] || normalizedPath, getDefaultLocale()), siteUrl) || siteUrl;

  return languages;
}

export function buildMetadataAlternates(path: string, currentLocale: Locale, siteUrl: string, localizedPaths?: Partial<Record<Locale, string>>) {
  const normalizedPath = normalizeSeoPath(path);

  return {
    canonical: absoluteSeoUrl(buildLocalizedPath(localizedPaths?.[currentLocale] || normalizedPath, currentLocale), siteUrl) || siteUrl,
    languages: buildAlternateLanguages(normalizedPath, siteUrl, localizedPaths)
  };
}

export function buildSitemapAlternates(path: string, siteUrl: string) {
  const languages = buildAlternateLanguages(path, siteUrl);
  if (!languages) {
    return undefined;
  }

  return {
    languages
  } satisfies MetadataRoute.Sitemap[number]["alternates"];
}
