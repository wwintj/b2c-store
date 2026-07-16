import { routing, type Locale } from "@/i18n/routing";

export type CategorySeoEntry = {
  title?: string;
  focusKeyword?: string;
  description?: string;
};

export type CategorySeoMetadata = Partial<Record<Locale, CategorySeoEntry>>;

export const categorySeoTitleMaxLength = 120;
export const categorySeoFocusKeywordMaxLength = 100;
export const categorySeoDescriptionMaxLength = 300;

function safeObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? { ...(value as Record<string, unknown>) }
    : {};
}

function cleanText(value: unknown, maxLength: number) {
  const text = typeof value === "string" ? value.trim() : "";
  return Array.from(text).slice(0, maxLength).join("").trim();
}

function cleanEntry(value: unknown): CategorySeoEntry | null {
  const record = safeObject(value);
  const entry: CategorySeoEntry = {};
  const title = cleanText(record.title, categorySeoTitleMaxLength);
  const focusKeyword = cleanText(record.focusKeyword, categorySeoFocusKeywordMaxLength);
  const description = cleanText(record.description, categorySeoDescriptionMaxLength);

  if (title) entry.title = title;
  if (focusKeyword) entry.focusKeyword = focusKeyword;
  if (description) entry.description = description;

  return entry.title || entry.focusKeyword || entry.description ? entry : null;
}

export function getCategorySeoMetadata(metadata: unknown): CategorySeoMetadata {
  const record = safeObject(metadata);
  const seoRecord = safeObject(record.seo);
  const seo: CategorySeoMetadata = {};

  for (const locale of routing.locales) {
    const entry = cleanEntry(seoRecord[locale]);
    if (entry) {
      seo[locale] = entry;
    }
  }

  return seo;
}

export function getCategorySeoEntry(metadata: unknown, locale: Locale): CategorySeoEntry {
  return getCategorySeoMetadata(metadata)[locale] ?? {};
}

export function readCategorySeoInput(formData: FormData): CategorySeoMetadata {
  const seo: CategorySeoMetadata = {};

  for (const locale of routing.locales) {
    const entry = cleanEntry({
      title: formData.get(`seo_${locale}_title`),
      focusKeyword: formData.get(`seo_${locale}_focusKeyword`),
      description: formData.get(`seo_${locale}_description`)
    });

    if (entry) {
      seo[locale] = entry;
    }
  }

  return seo;
}

export function mergeCategorySeoMetadata(existingMetadata: unknown, seo: CategorySeoMetadata) {
  const metadata = safeObject(existingMetadata);
  const normalizedSeo = getCategorySeoMetadata({ seo });

  if (Object.keys(normalizedSeo).length) {
    metadata.seo = normalizedSeo;
  } else {
    delete metadata.seo;
  }

  return metadata;
}

export function getCategorySeoStatus(metadata: unknown) {
  const seo = getCategorySeoMetadata(metadata);
  const entries = Object.values(seo);
  const hasAnyTitleOrDescription = entries.some((entry) => entry?.title || entry?.description);

  if (!hasAnyTitleOrDescription) {
    return "unset" as const;
  }

  const isComplete = routing.locales.every((locale) => {
    const entry = seo[locale];
    return Boolean(entry?.title && entry.description);
  });

  return isComplete ? "complete" as const : "partial" as const;
}
