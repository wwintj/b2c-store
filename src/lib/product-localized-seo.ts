import type { Locale } from "@/i18n/routing";

export const productLocalizedSlugMaxLength = 191;
export const productLocalizedSlugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type ProductLocalizedSeoValue = {
  locale: Locale;
  name: string;
  slug: string;
  shortDescription?: string | null;
  description?: string | null;
  seoTitle?: string | null;
  metaDescription?: string | null;
  focusKeyword?: string | null;
  seoTags?: unknown;
};

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export function normalizeProductLocalizedSlug(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, productLocalizedSlugMaxLength)
    .replace(/-+$/g, "");
}

export function productLocalizedSlugError(value: string) {
  const slug = value.trim();
  if (!slug) return "请填写当前语言的 URL Slug。";
  if (slug.length > productLocalizedSlugMaxLength) {
    return `Slug 不能超过 ${productLocalizedSlugMaxLength} 个字符。`;
  }
  if (!productLocalizedSlugPattern.test(slug)) {
    return "Slug 只能使用小写英文字母、数字和单个短横线，且不能以短横线开头或结尾。";
  }
  return "";
}

export function parseProductSeoTags(value: unknown) {
  if (Array.isArray(value)) {
    return Array.from(new Set(value.map(text).filter(Boolean))).slice(0, 20);
  }
  return Array.from(new Set(text(value).split(",").map((item) => item.trim()).filter(Boolean))).slice(0, 20);
}

export function productSeoTagsText(value: unknown) {
  return parseProductSeoTags(value).join(", ");
}

export function readLegacyProductSeo(metadata: unknown) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return {};
  const seo = (metadata as Record<string, unknown>).seo;
  if (!seo || typeof seo !== "object" || Array.isArray(seo)) return {};
  const value = seo as Record<string, unknown>;
  return {
    seoTitle: text(value.title),
    metaDescription: text(value.description),
    focusKeyword: text(value.focusKeyword),
    seoTags: value.tags
  };
}

export function withLegacyProductSeoFallback<T extends ProductLocalizedSeoValue>(value: T, metadata: unknown): T {
  if (value.locale !== "en") return value;
  const legacy = readLegacyProductSeo(metadata);
  return {
    ...value,
    seoTitle: text(value.seoTitle) || legacy.seoTitle,
    metaDescription: text(value.metaDescription) || legacy.metaDescription,
    focusKeyword: text(value.focusKeyword) || legacy.focusKeyword,
    seoTags: parseProductSeoTags(value.seoTags).length ? value.seoTags : legacy.seoTags
  };
}

export function isProductLocaleIndexable(value: ProductLocalizedSeoValue | null | undefined) {
  if (!value) return false;
  return Boolean(
    text(value.name) &&
    text(value.slug) &&
    (text(value.shortDescription) || text(value.description)) &&
    text(value.seoTitle) &&
    text(value.metaDescription)
  );
}

export function productLocalizedPath(slug: string) {
  return `/products/${slug}`;
}
