import { isLocale, routing, type Locale } from "@/i18n/routing";

export type IndexingSettings = {
  indexingEnabled: boolean;
  noindex: {
    paths: string[];
    extraPaths: string[];
  };
};

export const mandatoryPrivatePaths = [
  "/admin",
  "/api",
  "/account",
  "/cart",
  "/checkout",
  "/login",
  "/register",
  "/order-lookup",
  "/search",
  "/unsubscribe",
  "/uploads/contact",
  "/uploads/payment-proofs",
  "/uploads/payments"
] as const;

export function normalizeSeoRulePath(value: string) {
  const raw = value.trim();
  if (!raw) return "";

  let pathname = raw;
  if (/^https?:\/\//i.test(raw)) {
    try {
      pathname = new URL(raw).pathname;
    } catch {
      return "";
    }
  } else {
    pathname = raw.split("?")[0]?.split("#")[0] || "";
  }

  if (!pathname.startsWith("/")) {
    pathname = `/${pathname}`;
  }
  pathname = pathname.replace(/\/{2,}/g, "/");
  return pathname.length > 1 ? pathname.replace(/\/+$/, "") : "/";
}

export function stripSeoLocalePrefix(value: string) {
  const pathname = normalizeSeoRulePath(value);
  if (!pathname) return "";

  const segments = pathname.split("/");
  if (!isLocale(segments[1])) {
    return pathname;
  }

  return `/${segments.slice(2).join("/")}`.replace(/\/$/, "") || "/";
}

export function pathMatchesSeoRule(pathname: string, rulePath: string) {
  const path = stripSeoLocalePrefix(pathname);
  const rule = stripSeoLocalePrefix(rulePath);
  if (!path || !rule) return false;
  return path === rule || (rule !== "/" && path.startsWith(`${rule}/`));
}

export function normalizeSeoRuleList(values: readonly string[]) {
  return Array.from(new Set(values.map(normalizeSeoRulePath).filter(Boolean)));
}

export function parseSeoRuleListInput(value: string) {
  const rawPaths = value
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);
  const invalidPaths = rawPaths.filter((path) =>
    !path.startsWith("/") ||
    path.startsWith("//") ||
    path.includes("*") ||
    /^[a-z][a-z0-9+.-]*:/i.test(path)
  );

  return {
    paths: normalizeSeoRuleList(rawPaths.filter((path) => !invalidPaths.includes(path))),
    invalidPaths
  };
}

export function getEffectiveNoindexPaths(settings: Pick<IndexingSettings, "noindex">) {
  return normalizeSeoRuleList([
    ...mandatoryPrivatePaths,
    ...settings.noindex.paths,
    ...settings.noindex.extraPaths
  ]);
}

export function shouldNoindexSeoPath(pathname: string, settings: IndexingSettings) {
  if (!settings.indexingEnabled) return true;
  return getEffectiveNoindexPaths(settings).some((path) => pathMatchesSeoRule(pathname, path));
}

export function localizeProtectedPath(path: string, locale: Locale) {
  const normalized = stripSeoLocalePrefix(path);
  if (!normalized) return "";
  return locale === "zh"
    ? normalized
    : normalized === "/"
      ? `/${locale}`
      : `/${locale}${normalized}`;
}

export function getLocalizedProtectedPaths(paths: readonly string[]) {
  const normalizedPaths = normalizeSeoRuleList(paths);
  return normalizeSeoRuleList(
    normalizedPaths.flatMap((path) =>
      routing.locales.map((locale) => localizeProtectedPath(path, locale))
    )
  );
}
