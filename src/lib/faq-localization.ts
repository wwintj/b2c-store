import { routing, type Locale } from "@/i18n/routing";

export const faqLocales = routing.locales;

export const faqLocaleLabels: Record<Locale, string> = {
  zh: "中文",
  en: "English",
  es: "Español",
  fr: "Français",
  ru: "Русский",
  ar: "العربية"
};

export const faqFieldLimits = {
  categoryName: 120,
  categoryDescription: 1000,
  categorySlug: 80,
  question: 300,
  answer: 12000,
  aiInstructions: 2000
} as const;

export type FaqCategoryTranslationValue = {
  locale: string;
  name: string;
  description?: string | null;
};

export type FaqItemTranslationValue = {
  locale: string;
  question: string;
  answer: string;
};

export type FaqCategoryLocaleValue = {
  name: string;
  description: string;
};

export type FaqItemLocaleValue = {
  question: string;
  answer: string;
};

export type FaqTranslationCompleteness =
  | "complete"
  | "partial"
  | "legacy"
  | "empty";

function clean(value: string | null | undefined) {
  return String(value ?? "").trim();
}

function translationFor<T extends { locale: string }>(
  translations: readonly T[] | null | undefined,
  locale: Locale
) {
  return translations?.find((translation) => translation.locale === locale);
}

export function emptyFaqCategoryLocales(): Record<Locale, FaqCategoryLocaleValue> {
  return Object.fromEntries(
    faqLocales.map((locale) => [locale, { name: "", description: "" }])
  ) as Record<Locale, FaqCategoryLocaleValue>;
}

export function emptyFaqItemLocales(): Record<Locale, FaqItemLocaleValue> {
  return Object.fromEntries(
    faqLocales.map((locale) => [locale, { question: "", answer: "" }])
  ) as Record<Locale, FaqItemLocaleValue>;
}

export function faqCategoryLocalesFromTranslations(
  translations: readonly FaqCategoryTranslationValue[] | null | undefined
) {
  const values = emptyFaqCategoryLocales();
  for (const locale of faqLocales) {
    const translation = translationFor(translations, locale);
    values[locale] = {
      name: clean(translation?.name),
      description: clean(translation?.description)
    };
  }
  return values;
}

export function faqItemLocalesFromTranslations(
  translations: readonly FaqItemTranslationValue[] | null | undefined
) {
  const values = emptyFaqItemLocales();
  for (const locale of faqLocales) {
    const translation = translationFor(translations, locale);
    values[locale] = {
      question: clean(translation?.question),
      answer: clean(translation?.answer)
    };
  }
  return values;
}

export function resolveFaqCategoryLocale(
  category: {
    name?: string | null;
    description?: string | null;
    translations?: readonly FaqCategoryTranslationValue[] | null;
  },
  locale: Locale
): FaqCategoryLocaleValue & { resolvedLocale: Locale | "legacy" | null } {
  const current = translationFor(category.translations, locale);
  if (clean(current?.name)) {
    return {
      name: clean(current?.name),
      description: clean(current?.description),
      resolvedLocale: locale
    };
  }

  const english = translationFor(category.translations, "en");
  if (clean(english?.name)) {
    return {
      name: clean(english?.name),
      description: clean(english?.description),
      resolvedLocale: "en"
    };
  }

  const legacyName = clean(category.name);
  return {
    name: legacyName,
    description: clean(category.description),
    resolvedLocale: legacyName ? "legacy" : null
  };
}

export function resolveFaqItemLocale(
  item: {
    question?: string | null;
    answer?: string | null;
    translations?: readonly FaqItemTranslationValue[] | null;
  },
  locale: Locale
): FaqItemLocaleValue & { resolvedLocale: Locale | "legacy" | null } {
  const current = translationFor(item.translations, locale);
  if (clean(current?.question) && clean(current?.answer)) {
    return {
      question: clean(current?.question),
      answer: clean(current?.answer),
      resolvedLocale: locale
    };
  }

  const english = translationFor(item.translations, "en");
  if (clean(english?.question) && clean(english?.answer)) {
    return {
      question: clean(english?.question),
      answer: clean(english?.answer),
      resolvedLocale: "en"
    };
  }

  const legacyQuestion = clean(item.question);
  const legacyAnswer = clean(item.answer);
  if (legacyQuestion && legacyAnswer) {
    return {
      question: legacyQuestion,
      answer: legacyAnswer,
      resolvedLocale: "legacy"
    };
  }

  return { question: "", answer: "", resolvedLocale: null };
}

export function countCompleteFaqTranslations(
  translations: readonly FaqItemTranslationValue[] | null | undefined
) {
  return faqLocales.filter((locale) => {
    const translation = translationFor(translations, locale);
    return clean(translation?.question) && clean(translation?.answer);
  }).length;
}

export function getFaqTranslationCompleteness(item: {
  question?: string | null;
  answer?: string | null;
  translations?: readonly FaqItemTranslationValue[] | null;
}): {
  status: FaqTranslationCompleteness;
  completeCount: number;
} {
  const completeCount = countCompleteFaqTranslations(item.translations);
  if (completeCount === faqLocales.length) {
    return { status: "complete", completeCount };
  }
  if (completeCount > 0) {
    return { status: "partial", completeCount };
  }
  if (clean(item.question) && clean(item.answer)) {
    return { status: "legacy", completeCount: 0 };
  }
  return { status: "empty", completeCount: 0 };
}

export function hasCompleteFaqContent(item: {
  question?: string | null;
  answer?: string | null;
  translations?: readonly FaqItemTranslationValue[] | null;
}) {
  return getFaqTranslationCompleteness(item).status !== "empty";
}

export function isFaqLocaleComplete(value: FaqItemLocaleValue) {
  return Boolean(clean(value.question) && clean(value.answer));
}

export function isFaqCategoryLocaleComplete(value: FaqCategoryLocaleValue) {
  return Boolean(clean(value.name));
}
