import { isLocale, routing, type Locale } from "@/i18n/routing";

export const defaultPathLocale: Locale = "zh";

const englishCountries = new Set([
  "US",
  "GB",
  "CA",
  "AU",
  "NZ",
  "SG",
  "MY",
  "PH",
  "IN",
  "IE",
  "ZA"
]);

const spanishCountries = new Set([
  "ES",
  "MX",
  "AR",
  "CL",
  "CO",
  "PE",
  "VE",
  "EC",
  "BO",
  "PY",
  "UY",
  "CR",
  "PA",
  "GT",
  "HN",
  "SV",
  "NI",
  "DO",
  "CU",
  "PR"
]);

const frenchCountries = new Set([
  "FR",
  "BE",
  "CH",
  "LU",
  "MC",
  "MA",
  "DZ",
  "TN",
  "SN",
  "CI",
  "CM"
]);

const russianCountries = new Set(["RU", "BY", "KZ", "KG"]);

const arabicCountries = new Set([
  "SA",
  "AE",
  "QA",
  "KW",
  "BH",
  "OM",
  "YE",
  "JO",
  "LB",
  "SY",
  "IQ",
  "EG",
  "MA",
  "DZ",
  "TN",
  "LY",
  "SD"
]);

const chineseCountries = new Set(["CN", "HK", "MO", "TW"]);

export function detectLocaleFromCountry(countryCode?: string | null): Locale | null {
  const country = countryCode?.trim().toUpperCase();
  if (!country || country === "XX" || country === "T1") {
    return null;
  }

  if (chineseCountries.has(country)) return "zh";
  if (spanishCountries.has(country)) return "es";
  if (arabicCountries.has(country)) return "ar";
  if (frenchCountries.has(country)) return "fr";
  if (russianCountries.has(country)) return "ru";
  if (englishCountries.has(country)) return "en";

  return null;
}

export function detectLocaleFromAcceptLanguage(acceptLanguage?: string | null): Locale | null {
  if (!acceptLanguage) {
    return null;
  }

  const candidates = acceptLanguage
    .split(",")
    .map((item) => item.trim().split(";")[0]?.split("-")[0])
    .filter(Boolean);

  return candidates.find(isLocale) ?? null;
}

export function localePathFor(pathname: string, locale: Locale) {
  const normalizedPath = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const [, firstSegment, ...restSegments] = normalizedPath.split("/");
  const pathWithoutLocale = isLocale(firstSegment)
    ? `/${restSegments.join("/")}`.replace(/\/$/, "") || "/"
    : normalizedPath;

  if (locale === defaultPathLocale) {
    return pathWithoutLocale;
  }

  return pathWithoutLocale === "/" ? `/${locale}` : `/${locale}${pathWithoutLocale}`;
}

export function isSupportedLocale(value: string | undefined): value is Locale {
  return routing.locales.includes(value as Locale);
}
