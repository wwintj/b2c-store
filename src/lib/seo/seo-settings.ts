import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getPublicSiteDescription, getPublicSiteName, getPublicSiteUrl } from "@/lib/site-url";

export type SeoSettings = {
  enabled: boolean;
  siteUrl: string;
  defaultTitle: string;
  defaultDescription: string;
  defaultOgImage: string;
  indexingEnabled: boolean;
  sitemap: {
    enabled: boolean;
    includeHome: boolean;
    includeProducts: boolean;
    includeProductDetails: boolean;
    includeBlog: boolean;
    includeBlogPosts: boolean;
    includeAbout: boolean;
    includeContact: boolean;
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
const defaultAllowPaths = ["/", "/products", "/blog", "/about-us", "/contact-us"];
const defaultNoindexPaths = ["/admin", "/account", "/cart", "/checkout", "/login", "/register", "/api"];

export const defaultSeoSettings: SeoSettings = {
  enabled: true,
  siteUrl: getPublicSiteUrl(),
  defaultTitle: getPublicSiteName(),
  defaultDescription: getPublicSiteDescription(),
  defaultOgImage: "",
  indexingEnabled: true,
  sitemap: {
    enabled: true,
    includeHome: true,
    includeProducts: true,
    includeProductDetails: true,
    includeBlog: true,
    includeBlogPosts: true,
    includeAbout: true,
    includeContact: true,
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

function normalizeSeoSettings(value: Prisma.JsonValue | undefined): SeoSettings {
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

  return {
    enabled: readBoolean(record, "enabled", defaultSeoSettings.enabled),
    siteUrl: normalizeSiteUrl(readString(record.siteUrl)) || defaultSeoSettings.siteUrl,
    defaultTitle: readString(record.defaultTitle) || defaultSeoSettings.defaultTitle,
    defaultDescription: readString(record.defaultDescription) || defaultSeoSettings.defaultDescription,
    defaultOgImage: readString(record.defaultOgImage),
    indexingEnabled: readBoolean(record, "indexingEnabled", defaultSeoSettings.indexingEnabled),
    sitemap: {
      enabled: readBoolean(sitemap, "enabled", defaultSeoSettings.sitemap.enabled),
      includeHome: readBoolean(sitemap, "includeHome", defaultSeoSettings.sitemap.includeHome),
      includeProducts: readBoolean(sitemap, "includeProducts", defaultSeoSettings.sitemap.includeProducts),
      includeProductDetails: readBoolean(sitemap, "includeProductDetails", defaultSeoSettings.sitemap.includeProductDetails),
      includeBlog: readBoolean(sitemap, "includeBlog", defaultSeoSettings.sitemap.includeBlog),
      includeBlogPosts: readBoolean(sitemap, "includeBlogPosts", defaultSeoSettings.sitemap.includeBlogPosts),
      includeAbout: readBoolean(sitemap, "includeAbout", defaultSeoSettings.sitemap.includeAbout),
      includeContact: readBoolean(sitemap, "includeContact", defaultSeoSettings.sitemap.includeContact),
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

export async function getSeoSettings() {
  noStore();

  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: "seo.settings" }
    });

    return normalizeSeoSettings(setting?.value);
  } catch {
    return defaultSeoSettings;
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
