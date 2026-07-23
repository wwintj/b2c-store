import type { Locale } from "@/i18n/routing";

export const urlLifecycleActions = ["permanent_redirect", "temporary_redirect", "gone", "not_found"] as const;
export type UrlLifecycleAction = (typeof urlLifecycleActions)[number];

export type UrlLifecycleRule = {
  id: string;
  enabled: boolean;
  sourcePath: string;
  action: UrlLifecycleAction;
  targetPath: string;
  statusCode: 301 | 302 | 307 | 308 | 404 | 410;
  note: string;
  createdAt: string;
  updatedAt: string;
};

export type UrlLifecycleSettings = {
  rules: UrlLifecycleRule[];
};

export const defaultUrlLifecycleSettings: UrlLifecycleSettings = {
  rules: []
};

export const urlLifecycleActionLabels: Record<UrlLifecycleAction, string> = {
  permanent_redirect: "Permanent Redirect",
  temporary_redirect: "Temporary Redirect",
  gone: "Gone",
  not_found: "Not Found"
};

export const urlLifecycleStatusCodes: Record<UrlLifecycleAction, UrlLifecycleRule["statusCode"]> = {
  permanent_redirect: 301,
  temporary_redirect: 307,
  gone: 410,
  not_found: 404
};

const blockedExactPaths = new Set([
  "/",
  "/sitemap.xml",
  "/robots.txt",
  "/favicon.ico"
]);

const blockedPrefixes = [
  "/admin",
  "/api",
  "/_next",
  "/static",
  "/uploads"
];

export function normalizeLifecyclePath(value: string) {
  const raw = value.trim();
  if (!raw) return "";

  let pathname = raw;
  if (raw.startsWith("http://") || raw.startsWith("https://")) {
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
  if (pathname.length > 1) {
    pathname = pathname.replace(/\/+$/g, "");
  }
  return pathname || "";
}

export function isBlockedLifecyclePath(pathname: string) {
  const normalized = normalizeLifecyclePath(pathname);
  return (
    blockedExactPaths.has(normalized) ||
    blockedPrefixes.some((prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`))
  );
}

export function isBlockedLifecycleTargetPath(pathname: string) {
  const normalized = normalizeLifecyclePath(pathname);
  return (
    normalized !== "/" &&
    (blockedExactPaths.has(normalized) ||
      blockedPrefixes.some((prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`)))
  );
}

export function localizedLifecyclePath(path: string, locale: Locale) {
  const normalized = normalizeLifecyclePath(path);
  if (locale === "zh") {
    return normalized;
  }
  return normalizeLifecyclePath(`/${locale}${normalized}`);
}

export function createsRedirectCycle({
  rules,
  id,
  sourcePath,
  targetPath,
  enabled = true
}: {
  rules: UrlLifecycleRule[];
  id?: string;
  sourcePath: string;
  targetPath: string;
  enabled?: boolean;
}) {
  if (!enabled) return false;

  const redirects = new Map<string, string>();
  for (const rule of rules) {
    if (
      rule.id === id ||
      !rule.enabled ||
      (rule.action !== "permanent_redirect" && rule.action !== "temporary_redirect")
    ) {
      continue;
    }
    redirects.set(rule.sourcePath, rule.targetPath);
  }
  redirects.set(sourcePath, targetPath);

  const visited = new Set<string>();
  let current: string | undefined = sourcePath;
  while (current) {
    if (visited.has(current)) return true;
    visited.add(current);
    current = redirects.get(current);
  }
  return false;
}
