import type { MetadataRoute } from "next";
import { shouldNoindexSeoPath } from "@/lib/seo/indexing-policy";
import type { SeoSettings } from "@/lib/seo/seo-settings";
import { normalizeLifecyclePath } from "@/lib/seo/url-lifecycle-types";

export function safeSitemapLastModified(value?: Date | null, now = new Date()) {
  if (!value || Number.isNaN(value.getTime()) || value > now) return undefined;
  return value;
}

function isLifecycleSource(url: string, sourcePaths: Set<string>) {
  try {
    return sourcePaths.has(normalizeLifecyclePath(new URL(url).pathname));
  } catch {
    return sourcePaths.has(normalizeLifecyclePath(url));
  }
}

export function finalizeSitemapEntries(
  entries: MetadataRoute.Sitemap,
  settings: SeoSettings,
  sourcePaths: Set<string>
) {
  const unique = new Map<string, MetadataRoute.Sitemap[number]>();
  for (const item of entries) {
    let pathname = item.url;
    try {
      pathname = new URL(item.url).pathname;
    } catch {
      // Relative URLs are normalized by the same policy below.
    }
    if (shouldNoindexSeoPath(pathname, settings) || isLifecycleSource(item.url, sourcePaths)) {
      continue;
    }
    unique.set(item.url, item);
  }
  return [...unique.values()];
}
