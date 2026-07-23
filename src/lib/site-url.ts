import type { Locale } from "@/i18n/routing";

const developmentSiteUrl = "http://localhost:3000";
export const neutralFallbackSiteName = "Online Store";

type SiteNameEnvironment = {
  NEXT_PUBLIC_SITE_NAME?: string;
  SITE_NAME?: string;
  STORE_NAME?: string;
};

function cleanSiteName(value: string | null | undefined) {
  return value?.trim() || "";
}

function normalizePublicUrl(value: string) {
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return "";
    }
    return `${parsed.origin}${parsed.pathname === "/" ? "" : parsed.pathname}`.replace(/\/+$/, "");
  } catch {
    return "";
  }
}

function isProductionBuild() {
  return process.env.NEXT_PHASE === "phase-production-build" || process.env.npm_lifecycle_event === "build";
}

export function getPublicSiteUrl() {
  const configuredValue =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.APP_URL?.trim() ||
    process.env.NEXTAUTH_URL?.trim() ||
    "";

  if (configuredValue) {
    const normalized = normalizePublicUrl(configuredValue);
    if (!normalized) {
      throw new Error("Invalid site URL. Set NEXT_PUBLIC_SITE_URL, APP_URL, or NEXTAUTH_URL to an HTTP(S) URL.");
    }
    return normalized;
  }

  if (process.env.NODE_ENV === "production" && !isProductionBuild()) {
    throw new Error("Missing site URL. Set NEXT_PUBLIC_SITE_URL, APP_URL, or NEXTAUTH_URL.");
  }

  return developmentSiteUrl;
}

export function resolvePublicSiteName(
  configuredSiteName?: string | null,
  environment: SiteNameEnvironment = {
    NEXT_PUBLIC_SITE_NAME: process.env.NEXT_PUBLIC_SITE_NAME,
    SITE_NAME: process.env.SITE_NAME,
    STORE_NAME: process.env.STORE_NAME
  }
) {
  return (
    cleanSiteName(configuredSiteName) ||
    cleanSiteName(environment.NEXT_PUBLIC_SITE_NAME) ||
    cleanSiteName(environment.SITE_NAME) ||
    cleanSiteName(environment.STORE_NAME) ||
    neutralFallbackSiteName
  );
}

export function getPublicSiteName() {
  return resolvePublicSiteName();
}

export function resolveAdminSiteName(
  configuredAdminSiteName: string | null | undefined,
  frontendSiteName: string
) {
  return cleanSiteName(configuredAdminSiteName) || `${frontendSiteName} Admin`;
}

export function resolveLocalizedLogoAlt(
  logoAlt: Partial<Record<Locale, string>>,
  locale: Locale,
  siteName: string
) {
  return cleanSiteName(logoAlt[locale]) || cleanSiteName(logoAlt.en) || siteName;
}

export function getLocalizedPublicSiteDescription(
  locale: string,
  siteName = getPublicSiteName()
) {
  const descriptions: Record<Locale, string> = {
    zh: `探索 ${siteName} 的产品、服务与企业信息。`,
    en: `Explore products, services, and company information from ${siteName}.`,
    es: `Descubre los productos, servicios y la información de ${siteName}.`,
    fr: `Découvrez les produits, les services et les informations de ${siteName}.`,
    ru: `Ознакомьтесь с товарами, услугами и информацией о ${siteName}.`,
    ar: `استكشف منتجات ${siteName} وخدماتها ومعلومات الشركة.`
  };
  const supportedLocales: Locale[] = ["zh", "en", "es", "fr", "ru", "ar"];
  const resolvedLocale = supportedLocales.includes(locale as Locale)
    ? (locale as Locale)
    : "en";

  return descriptions[resolvedLocale];
}

export function getPublicSiteDescription(siteName = getPublicSiteName()) {
  return getLocalizedPublicSiteDescription("en", siteName);
}
