import { routing, type Locale } from "@/i18n/routing";
import type { HomepageSeoLocaleSettings } from "@/lib/seo/seo-settings";

export const homepageSeoAiFields = [
  "title",
  "focusKeyword",
  "metaDescription",
  "ogTitle",
  "ogDescription"
] as const;

export type HomepageSeoAiField = typeof homepageSeoAiFields[number];
export type HomepageSeoAiLocaleDraft = Pick<HomepageSeoLocaleSettings, HomepageSeoAiField>;
export type HomepageSeoAiDraft = {
  locales: Partial<Record<Locale, HomepageSeoAiLocaleDraft>>;
};

export const homepageSeoAiFieldLimits: Record<HomepageSeoAiField, number> = {
  title: 70,
  focusKeyword: 100,
  metaDescription: 180,
  ogTitle: 90,
  ogDescription: 220
};

export const homepageSeoAiFieldLabels: Record<HomepageSeoAiField, string> = {
  title: "SEO 标题",
  focusKeyword: "Focus Keyword",
  metaDescription: "Meta Description",
  ogTitle: "OG 标题",
  ogDescription: "OG 描述"
};

export function homepageSeoAiSelectionKey(locale: Locale, field: HomepageSeoAiField) {
  return `${locale}:${field}`;
}

export function toHomepageSeoAiLocales(
  values: Record<Locale, HomepageSeoLocaleSettings>
): Record<Locale, HomepageSeoAiLocaleDraft> {
  return Object.fromEntries(
    routing.locales.map((locale) => [
      locale,
      Object.fromEntries(
        homepageSeoAiFields.map((field) => [field, values[locale][field]])
      ) as HomepageSeoAiLocaleDraft
    ])
  ) as Record<Locale, HomepageSeoAiLocaleDraft>;
}

export function applyHomepageSeoAiDraft(
  current: Record<Locale, HomepageSeoLocaleSettings>,
  draft: HomepageSeoAiDraft,
  selectedFields: ReadonlySet<string>
) {
  return Object.fromEntries(
    routing.locales.map((locale) => {
      const localeDraft = draft.locales[locale];
      if (!localeDraft) return [locale, current[locale]];

      const next = { ...current[locale] };
      for (const field of homepageSeoAiFields) {
        if (selectedFields.has(homepageSeoAiSelectionKey(locale, field))) {
          next[field] = localeDraft[field];
        }
      }
      return [locale, next];
    })
  ) as Record<Locale, HomepageSeoLocaleSettings>;
}
