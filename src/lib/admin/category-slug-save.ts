import { routing, type Locale } from "@/i18n/routing";

export type CategorySlugConflictCategory =
  | "legacy_current"
  | "translation_current"
  | "redirect_history";

export type CategorySlugConflict = {
  category: CategorySlugConflictCategory;
  locale: Locale;
  source: "categories" | "category_translations" | "category_slug_redirects";
};

export const categorySlugLocaleLabels: Record<Locale, string> = {
  en: "English",
  zh: "中文",
  es: "西班牙语",
  fr: "法语",
  ru: "俄语",
  ar: "阿拉伯语"
};

const conflictPriority: Record<CategorySlugConflictCategory, number> = {
  legacy_current: 0,
  translation_current: 1,
  redirect_history: 2
};

export function categoryLegacySlug<T extends { locale: Locale; slug: string }>(translations: T[]) {
  return translations.find((translation) => translation.locale === "en")?.slug ?? "";
}

export function categorySlugRedirectPlan(oldSlug: string | undefined, nextSlug: string) {
  return {
    reusedSlugToDelete: nextSlug,
    oldSlugToCreate: oldSlug && oldSlug !== nextSlug ? oldSlug : null
  };
}

export function categorySlugConflictFeedback(conflicts: CategorySlugConflict[]) {
  const uniqueConflicts = Array.from(new Map(
    conflicts.map((conflict) => [`${conflict.category}:${conflict.locale}`, conflict])
  ).values()).sort((left, right) => {
    const localeDifference = routing.locales.indexOf(left.locale) - routing.locales.indexOf(right.locale);
    return localeDifference || conflictPriority[left.category] - conflictPriority[right.category];
  });
  const messages = uniqueConflicts.map((conflict) => {
    const label = categorySlugLocaleLabels[conflict.locale];
    return conflict.category === "redirect_history"
      ? `${label} Slug 已被其他分类的历史链接占用，请更换。`
      : `${label} Slug 已被其他分类使用，请更换。`;
  });

  return messages.length ? messages.join(" ") : "分类 Slug 冲突，请更换后重试。";
}

export function categorySlugConflictCode(conflicts: CategorySlugConflict[]) {
  const conflict = conflicts[0];
  if (!conflict) return "category_slug_conflict";
  const kind = conflict.category === "redirect_history" ? "history" : "current";
  return `category_slug_${conflict.locale}_${kind}`;
}

export function categorySlugErrorMessage(code: string) {
  if (code === "category_slug_conflict") return "分类 Slug 冲突，请更换后重试。";
  const match = code.match(/^category_slug_(zh|en|es|fr|ru|ar)_(current|history|pair|invalid)$/);
  if (!match) return "";
  const locale = match[1] as Locale;
  const kind = match[2];
  const label = categorySlugLocaleLabels[locale];
  if (kind === "history") return `${label} Slug 已被其他分类的历史链接占用，请更换。`;
  if (kind === "current") return `${label} Slug 已被其他分类使用，请更换。`;
  if (kind === "pair") return `${label}名称和 Slug 必须同时填写或同时留空。`;
  return `${label} Slug 格式无效，只能使用小写英文字母、数字和单个短横线。`;
}
