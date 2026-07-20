import { routing, type Locale } from "@/i18n/routing";
import type { CategorySeoEntry } from "@/lib/category-seo";
import type { CategoryLocalizationDraft } from "@/lib/ai/deepseek-category-localization";

type CategoryLocaleContent = {
  name: string;
  slug: string;
  description: string;
};

type CategorySeoContent = {
  title: string;
  focusKeyword: string;
  description: string;
};

export type CategoryEditorValues = {
  name: string;
  slug: string;
  description: string;
  translations: Partial<Record<Locale, CategoryLocaleContent>>;
  seo: Partial<Record<Locale, CategorySeoContent>>;
};

export type CategoryAiApplyOptions = {
  overwriteExisting: boolean;
  overwriteSlug: boolean;
};

export function categoryEditorPanelClass(active: boolean, visibleClassName = "grid") {
  return active ? visibleClassName : "hidden";
}

export function categoryTranslationInputName(locale: Locale, field: "name" | "slug" | "description") {
  return `translation_${locale}_${field}`;
}

export function categorySeoInputName(locale: Locale, field: "title" | "focusKeyword" | "description") {
  return `seo_${locale}_${field}`;
}

export function normalizeCategoryEnabledLocales(enabledLocales?: readonly Locale[]) {
  const locales = (enabledLocales ?? routing.locales).filter((locale, index, values) => (
    routing.locales.includes(locale) && values.indexOf(locale) === index
  ));
  return locales.length ? locales : [...routing.locales];
}

export function orderCategoryLocales(defaultLocale: Locale, enabledLocales?: readonly Locale[]) {
  const enabled = normalizeCategoryEnabledLocales(enabledLocales);
  return [
    defaultLocale,
    ...enabled.filter((locale) => locale !== defaultLocale),
    ...routing.locales.filter((locale) => locale !== defaultLocale && !enabled.includes(locale))
  ].filter((locale, index, values) => values.indexOf(locale) === index);
}

export function getCategoryLocaleContent(values: CategoryEditorValues, locale: Locale) {
  if (locale === "en") return { name: values.name, slug: values.slug, description: values.description };
  return values.translations[locale] ?? { name: "", slug: "", description: "" };
}

export function getCategoryTranslationCompletion(values: CategoryEditorValues, enabledLocales?: readonly Locale[]) {
  const locales = normalizeCategoryEnabledLocales(enabledLocales);
  const completedNames = locales.filter((locale) => getCategoryLocaleContent(values, locale).name.trim()).length;
  const completedSlugs = locales.filter((locale) => getCategoryLocaleContent(values, locale).slug.trim()).length;
  const completedDescriptions = locales.filter((locale) => getCategoryLocaleContent(values, locale).description.trim()).length;
  return {
    total: locales.length,
    completedNames,
    completedSlugs,
    completedDescriptions,
    missingNameLocales: locales.filter((locale) => !getCategoryLocaleContent(values, locale).name.trim()),
    missingSlugLocales: locales.filter((locale) => !getCategoryLocaleContent(values, locale).slug.trim()),
    missingDescriptionLocales: locales.filter((locale) => !getCategoryLocaleContent(values, locale).description.trim())
  };
}

export function isCategorySeoLocaleComplete(values: CategoryEditorValues, locale: Locale) {
  const seo = values.seo[locale];
  // Match the existing category SEO status: title and description are required.
  return Boolean(seo?.title.trim() && seo.description.trim());
}

export function getCategorySeoCompletion(values: CategoryEditorValues, enabledLocales?: readonly Locale[]) {
  const locales = normalizeCategoryEnabledLocales(enabledLocales);
  const missingLocales = locales.filter((locale) => !isCategorySeoLocaleComplete(values, locale));
  return {
    total: locales.length,
    completed: locales.length - missingLocales.length,
    missingLocales
  };
}

export function getCategoryLocaleMissingFields(values: CategoryEditorValues, locale: Locale) {
  const content = getCategoryLocaleContent(values, locale);
  const seo = values.seo[locale];
  return [
    !content.name.trim() ? "名称" : null,
    !content.slug.trim() ? "Slug" : null,
    !content.description.trim() ? "描述" : null,
    !seo?.title.trim() ? "SEO Title" : null,
    !seo?.focusKeyword.trim() ? "Focus Keyword" : null,
    !seo?.description.trim() ? "Meta Description" : null
  ].filter((field): field is string => Boolean(field));
}

export function resolveInitialTranslationLocale(
  values: CategoryEditorValues,
  defaultLocale: Locale,
  enabledLocales?: readonly Locale[]
) {
  const enabled = normalizeCategoryEnabledLocales(enabledLocales);
  return enabled.find((locale) => !getCategoryLocaleContent(values, locale).name.trim())
    ?? enabled.find((locale) => !getCategoryLocaleContent(values, locale).slug.trim())
    ?? defaultLocale;
}

export function resolveInitialSeoLocale(
  values: CategoryEditorValues,
  defaultLocale: Locale,
  enabledLocales?: readonly Locale[]
) {
  const enabled = normalizeCategoryEnabledLocales(enabledLocales);
  return enabled.find((locale) => !isCategorySeoLocaleComplete(values, locale))
    ?? defaultLocale;
}

export function resolveInitialCategoryEditorLocale(
  values: CategoryEditorValues,
  defaultLocale: Locale,
  enabledLocales?: readonly Locale[]
) {
  const enabled = normalizeCategoryEnabledLocales(enabledLocales);
  const incompleteLocale = enabled.find((locale) => !getCategoryLocaleContent(values, locale).name.trim())
    ?? enabled.find((locale) => !getCategoryLocaleContent(values, locale).slug.trim())
    ?? enabled.find((locale) => !isCategorySeoLocaleComplete(values, locale))
  if (incompleteLocale) return incompleteLocale;
  return [defaultLocale, "en", "zh", ...enabled, ...routing.locales]
    .find((locale): locale is Locale => routing.locales.includes(locale as Locale))
    ?? routing.defaultLocale;
}

export function applyCategoryLocalizationDraft<T extends CategoryEditorValues>(
  current: T,
  draft: CategoryLocalizationDraft,
  options: CategoryAiApplyOptions
): T {
  const next = { ...current, translations: { ...current.translations }, seo: { ...current.seo } } as T;
  const shouldFill = (value: string) => options.overwriteExisting || !value.trim();

  for (const translation of draft.translations) {
    if (translation.locale === "en") {
      if (shouldFill(next.name)) next.name = translation.name;
      if ((options.overwriteExisting && options.overwriteSlug) || !next.slug.trim()) next.slug = translation.slug;
      if (shouldFill(next.description)) next.description = translation.description;
      continue;
    }
    const existing = next.translations[translation.locale] ?? { name: "", slug: "", description: "" };
    next.translations[translation.locale] = {
      name: shouldFill(existing.name) ? translation.name : existing.name,
      slug: ((options.overwriteExisting && options.overwriteSlug) || !existing.slug.trim()) ? translation.slug : existing.slug,
      description: shouldFill(existing.description) ? translation.description : existing.description
    };
  }
  return next;
}

export function applyCategorySeoDraft<T extends CategoryEditorValues>(
  current: T,
  draft: Partial<Record<Locale, CategorySeoEntry>>,
  overwriteExisting: boolean
): T {
  const next = { ...current, seo: { ...current.seo } } as T;
  const shouldFill = (value: string) => overwriteExisting || !value.trim();
  for (const locale of routing.locales) {
    const entry = draft[locale];
    if (!entry) continue;
    const existing = next.seo[locale] ?? { title: "", focusKeyword: "", description: "" };
    next.seo[locale] = {
      title: entry.title && shouldFill(existing.title) ? entry.title : existing.title,
      focusKeyword: entry.focusKeyword && shouldFill(existing.focusKeyword) ? entry.focusKeyword : existing.focusKeyword,
      description: entry.description && shouldFill(existing.description) ? entry.description : existing.description
    };
  }
  return next;
}
