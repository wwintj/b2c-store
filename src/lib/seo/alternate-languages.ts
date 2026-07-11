import type { MetadataRoute } from "next";
import { defaultPathLocale, localePathFor } from "@/i18n/locale-detection";
import { routing, type Locale } from "@/i18n/routing";
import type { SiteLanguageSettings } from "@/lib/settings/site-language-settings";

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

function resolveSeoLocales(settings?: Pick<SiteLanguageSettings, "enabledLocales">) {
  return settings?.enabledLocales?.length ? settings.enabledLocales : getSupportedLocales();
}

function resolveSeoDefaultLocale(settings?: Pick<SiteLanguageSettings, "defaultLocale" | "enabledLocales">) {
  if (settings?.defaultLocale && settings.enabledLocales.includes(settings.defaultLocale)) {
    return settings.defaultLocale;
  }
  return settings?.enabledLocales?.[0] ?? getDefaultLocale();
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

export function buildAlternateLanguages(
  path: string,
  siteUrl: string,
  localizedPaths?: Partial<Record<Locale, string>>,
  languageSettings?: Pick<SiteLanguageSettings, "defaultLocale" | "enabledLocales">
) {
  const normalizedPath = normalizeSeoPath(path);
  if (!isPublicSeoPath(normalizedPath)) {
    return undefined;
  }

  const enabledLocales = resolveSeoLocales(languageSettings);
  const defaultLocale = resolveSeoDefaultLocale(languageSettings);
  const localePaths = localizedPaths
    ? enabledLocales.flatMap((locale) => {
        const localizedPath = localizedPaths[locale];
        return localizedPath ? [{ locale, path: localizedPath }] : [];
      })
    : enabledLocales.map((locale) => ({ locale, path: normalizedPath }));
  if (!localePaths.length) {
    return undefined;
  }
  const languages = Object.fromEntries(
    localePaths.map(({ locale, path }) => [
      locale,
      absoluteSeoUrl(buildLocalizedPath(path, locale), siteUrl)
    ])
  ) as Record<string, string>;
  const defaultPath =
    localePaths.find((item) => item.locale === defaultLocale) ||
    localePaths.find((item) => item.locale === getDefaultLocale()) ||
    localePaths[0];

  languages["x-default"] =
    absoluteSeoUrl(buildLocalizedPath(defaultPath.path, defaultPath.locale), siteUrl) || siteUrl;

  return languages;
}

export function buildMetadataAlternates(
  path: string,
  currentLocale: Locale,
  siteUrl: string,
  localizedPaths?: Partial<Record<Locale, string>>,
  languageSettings?: Pick<SiteLanguageSettings, "defaultLocale" | "enabledLocales">
) {
  const normalizedPath = normalizeSeoPath(path);
  const defaultLocale = resolveSeoDefaultLocale(languageSettings);
  const canonicalLocale = languageSettings?.enabledLocales.includes(currentLocale) ? currentLocale : defaultLocale;
  const canonicalPath = localizedPaths?.[canonicalLocale] || localizedPaths?.[defaultLocale] || normalizedPath;

  return {
    canonical: absoluteSeoUrl(buildLocalizedPath(canonicalPath, canonicalLocale), siteUrl) || siteUrl,
    languages: buildAlternateLanguages(normalizedPath, siteUrl, localizedPaths, languageSettings)
  };
}

export function buildSitemapAlternates(path: string, siteUrl: string, languageSettings?: Pick<SiteLanguageSettings, "defaultLocale" | "enabledLocales">) {
  const languages = buildAlternateLanguages(path, siteUrl, undefined, languageSettings);
  if (!languages) {
    return undefined;
  }

  return {
    languages
  } satisfies MetadataRoute.Sitemap[number]["alternates"];
}
