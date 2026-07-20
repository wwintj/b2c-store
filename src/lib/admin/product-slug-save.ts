import { routing, type Locale } from "@/i18n/routing";

export type ProductSlugConflictCategory =
  | "legacy_current"
  | "translation_current"
  | "redirect_history";

export type ProductSlugConflict = {
  category: ProductSlugConflictCategory;
  locale: Locale;
  source: "products" | "product_translations" | "product_slug_redirects";
};

export const productSlugLocaleLabels: Record<Locale, string> = {
  en: "English",
  zh: "中文",
  es: "西班牙语",
  fr: "法语",
  ru: "俄语",
  ar: "阿拉伯语"
};

const conflictPriority: Record<ProductSlugConflictCategory, number> = {
  legacy_current: 0,
  translation_current: 1,
  redirect_history: 2
};

export function productLegacySlug<T extends { locale: Locale; slug: string }>(translations: T[]) {
  return translations.find((translation) => translation.locale === "en")?.slug ?? "";
}

export function productSlugRedirectPlan(oldSlug: string | undefined, nextSlug: string) {
  return {
    reusedSlugToDelete: nextSlug,
    oldSlugToCreate: oldSlug && oldSlug !== nextSlug ? oldSlug : null
  };
}

export function productSlugConflictFeedback(conflicts: ProductSlugConflict[]) {
  const uniqueConflicts = Array.from(new Map(
    conflicts.map((conflict) => [`${conflict.category}:${conflict.locale}`, conflict])
  ).values()).sort((left, right) => {
    const localeDifference = routing.locales.indexOf(left.locale) - routing.locales.indexOf(right.locale);
    return localeDifference || conflictPriority[left.category] - conflictPriority[right.category];
  });
  const fieldErrors: Record<string, string> = {};

  for (const conflict of uniqueConflicts) {
    const field = `translation_${conflict.locale}_slug`;
    if (fieldErrors[field]) continue;
    const label = productSlugLocaleLabels[conflict.locale];
    const subject = conflict.locale === "en" ? ` ${label}` : label;
    fieldErrors[field] = conflict.category === "redirect_history"
      ? `此${subject} Slug 已被其他产品的历史 URL 占用，请更换。`
      : `此${subject} Slug 已被其他产品使用，请更换。`;
  }

  const locales = routing.locales.filter((locale) => fieldErrors[`translation_${locale}_slug`]);
  return {
    fieldErrors,
    formError: locales.length
      ? `产品 Slug 冲突：${locales.map((locale) => productSlugLocaleLabels[locale]).join("、")}。请修改标红字段。`
      : "产品 Slug 冲突，请修改标红字段。"
  };
}

export function prismaUniqueTarget(error: unknown) {
  if (!error || typeof error !== "object" || !("meta" in error)) return [];
  const target = (error as { meta?: { target?: unknown } }).meta?.target;
  if (Array.isArray(target)) return target.filter((item): item is string => typeof item === "string");
  return typeof target === "string" ? [target] : [];
}
