const developmentSiteUrl = "http://localhost:3000";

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

export function getPublicSiteName() {
  return (
    process.env.NEXT_PUBLIC_SITE_NAME?.trim() ||
    process.env.SITE_NAME?.trim() ||
    process.env.STORE_NAME?.trim() ||
    "B2C Store"
  );
}

export function getPublicSiteDescription(siteName = getPublicSiteName()) {
  return `Online store for ${siteName}.`;
}
