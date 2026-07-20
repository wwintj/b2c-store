export const categoryLocalizedSlugMaxLength = 191;
export const categoryLocalizedSlugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function normalizeCategoryLocalizedSlug(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, categoryLocalizedSlugMaxLength)
    .replace(/-+$/g, "");
}

export function categoryLocalizedSlugError(value: string) {
  const slug = value.trim();
  if (!slug) return "请填写当前语言的分类 URL Slug。";
  if (slug.length > categoryLocalizedSlugMaxLength) {
    return `Slug 不能超过 ${categoryLocalizedSlugMaxLength} 个字符。`;
  }
  if (!categoryLocalizedSlugPattern.test(slug)) {
    return "Slug 只能使用小写英文字母、数字和单个短横线。";
  }
  return "";
}

export function categoryLocalizedPath(slug: string) {
  return `/products/category/${slug}`;
}

export function resolveCategoryCanonicalSlug(
  translations: Array<{ locale: string; slug: string }>,
  locale: string,
  legacySlug: string
) {
  return translations.find((item) => item.locale === locale)?.slug
    || translations.find((item) => item.locale === "en")?.slug
    || legacySlug;
}

export function uniqueCategoryIdForSlugMatches(categoryIds: string[]) {
  const uniqueIds = Array.from(new Set(categoryIds));
  return uniqueIds.length === 1 ? uniqueIds[0] : null;
}
