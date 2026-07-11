import { isLocale, type Locale } from "@/i18n/routing";
import { localePathFor } from "@/i18n/locale-detection";
import { normalizeLifecyclePath } from "@/lib/seo/url-lifecycle-types";

function cleanBlogPathPart(value?: string | null) {
  return (value || "")
    .trim()
    .split("?")[0]
    ?.split("#")[0]
    ?.replace(/^\/+|\/+$/g, "")
    .replace(/\/{2,}/g, "/") || "";
}

export function buildBlogPublicPath(locale: Locale | string, slug?: string | null) {
  if (!isLocale(String(locale))) return "";
  const cleanSlug = cleanBlogPathPart(slug);
  const path = cleanSlug ? `/blog/${cleanSlug}` : "/blog";
  return localePathFor(path, locale as Locale);
}

export function buildBlogLifecyclePath(locale: Locale | string, slug?: string | null) {
  return normalizeLifecyclePath(buildBlogPublicPath(locale, slug));
}
