import { routing, type Locale } from "@/i18n/routing";

export const mediaSeoFieldLimits = {
  alt: 1000,
  title: 1000,
  caption: 5000,
  description: 10000
} as const;

export type MediaSeoField = keyof typeof mediaSeoFieldLimits;

export type MediaLocalizedSeoEntry = Record<MediaSeoField, string>;

export type MediaLocalizedSeo = Partial<Record<Locale, MediaLocalizedSeoEntry>>;

export type MediaSeoLegacyValues = Partial<MediaLocalizedSeoEntry>;

export type MediaSeoLocaleStatus = "complete" | "partial" | "empty";

export type MediaSeoLocaleErrors = Partial<Record<MediaSeoField, string>>;

export type ResolvedMediaSeo = MediaLocalizedSeoEntry & {
  sources: Record<MediaSeoField, string>;
  usesFallback: boolean;
};

const emptyEntry: MediaLocalizedSeoEntry = {
  alt: "",
  title: "",
  caption: "",
  description: ""
};

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function clean(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export function isMediaSeoLocale(value: unknown): value is Locale {
  return typeof value === "string" && routing.locales.includes(value as Locale);
}

export function normalizeMediaSeoEntry(value: unknown): MediaLocalizedSeoEntry {
  const record = object(value);
  return {
    alt: clean(record.alt),
    title: clean(record.title),
    caption: clean(record.caption),
    description: clean(record.description)
  };
}

export function normalizeMediaLocalizedSeo(value: unknown): MediaLocalizedSeo {
  const record = object(value);
  const result: MediaLocalizedSeo = {};

  for (const locale of routing.locales) {
    if (!(locale in record)) continue;
    const entry = normalizeMediaSeoEntry(record[locale]);
    if (Object.values(entry).some(Boolean)) result[locale] = entry;
  }

  return result;
}

export function readMediaLocalizedSeo(metadata: unknown): MediaLocalizedSeo {
  return normalizeMediaLocalizedSeo(object(metadata).localizedSeo);
}

export function mediaSeoEntryForLocale(value: unknown, locale: Locale): MediaLocalizedSeoEntry {
  return normalizeMediaLocalizedSeo(value)[locale] ?? { ...emptyEntry };
}

export function validateMediaSeoEntry(value: unknown) {
  const entry = normalizeMediaSeoEntry(value);
  const errors: Partial<Record<MediaSeoField, string>> = {};

  for (const field of Object.keys(mediaSeoFieldLimits) as MediaSeoField[]) {
    const limit = mediaSeoFieldLimits[field];
    if (entry[field].length > limit) errors[field] = `${field} 不能超过 ${limit} 个字符。`;
  }

  return { entry, errors, valid: Object.keys(errors).length === 0 };
}

export function mergeMediaLocalizedSeo(
  current: unknown,
  locale: Locale,
  entry: MediaLocalizedSeoEntry
): MediaLocalizedSeo {
  return {
    ...normalizeMediaLocalizedSeo(current),
    [locale]: normalizeMediaSeoEntry(entry)
  };
}

export function mergeMediaLocalizedSeoEntries(
  current: unknown,
  entries: Partial<Record<Locale, MediaLocalizedSeoEntry>>
): MediaLocalizedSeo {
  const next = { ...normalizeMediaLocalizedSeo(current) };
  for (const [locale, entry] of Object.entries(entries)) {
    if (!isMediaSeoLocale(locale)) continue;
    next[locale] = normalizeMediaSeoEntry(entry);
  }
  return next;
}

export function validateMediaSeoEntries(value: unknown) {
  const record = object(value);
  const entries: Partial<Record<Locale, MediaLocalizedSeoEntry>> = {};
  const localeErrors: Partial<Record<Locale, MediaSeoLocaleErrors>> = {};
  const invalidLocales: string[] = [];

  for (const [locale, candidate] of Object.entries(record)) {
    if (!isMediaSeoLocale(locale)) {
      invalidLocales.push(locale);
      continue;
    }
    const validation = validateMediaSeoEntry(candidate);
    entries[locale] = validation.entry;
    if (!validation.valid) localeErrors[locale] = validation.errors;
  }

  return {
    entries,
    localeErrors,
    invalidLocales,
    valid: invalidLocales.length === 0 && Object.keys(entries).length > 0 && Object.keys(localeErrors).length === 0
  };
}

export function getDirtyMediaSeoLocales(
  drafts: unknown,
  saved: unknown,
  locales: Locale[]
) {
  const normalizedDrafts = normalizeMediaLocalizedSeo(drafts);
  const normalizedSaved = normalizeMediaLocalizedSeo(saved);
  return locales.filter((locale) => JSON.stringify(normalizedDrafts[locale] ?? emptyEntry) !== JSON.stringify(normalizedSaved[locale] ?? emptyEntry));
}

export function mergeMediaSeoAiDrafts({
  current,
  translations,
  selectedLocales,
  overwrite
}: {
  current: unknown;
  translations: Array<{ locale: Locale; seo: MediaLocalizedSeoEntry }>;
  selectedLocales: Locale[];
  overwrite: boolean;
}) {
  const next = { ...normalizeMediaLocalizedSeo(current) };
  const selected = new Set(selectedLocales);
  for (const item of translations) {
    if (!selected.has(item.locale)) continue;
    const existing = next[item.locale] ?? emptyEntry;
    next[item.locale] = Object.fromEntries(
      (Object.keys(emptyEntry) as MediaSeoField[]).map((field) => [
        field,
        overwrite || !existing[field].trim() ? item.seo[field] : existing[field]
      ])
    ) as MediaLocalizedSeoEntry;
  }
  return next;
}

export function mediaSeoLocaleStatus(value: unknown, locale: Locale): MediaSeoLocaleStatus {
  const entry = mediaSeoEntryForLocale(value, locale);
  const count = Object.values(entry).filter(Boolean).length;
  if (count === 0) return "empty";
  if (count === 4) return "complete";
  return "partial";
}

export function isMediaSeoLocaleComplete(value: unknown, locale: Locale) {
  return mediaSeoLocaleStatus(value, locale) === "complete";
}

export function summarizeMediaLocalizedSeo(value: unknown, locales: Locale[]) {
  const localizedSeo = normalizeMediaLocalizedSeo(value);
  const statuses = Object.fromEntries(locales.map((locale) => [locale, mediaSeoLocaleStatus(localizedSeo, locale)])) as Record<Locale, MediaSeoLocaleStatus>;
  const completed = locales.filter((locale) => Boolean(localizedSeo[locale]?.alt)).length;
  return { statuses, completed, total: locales.length };
}

export function resolveMediaSeoForLocale({
  locale,
  defaultLocale,
  productLocalizedSeo,
  libraryLocalizedSeo,
  legacyProduct,
  legacyLibrary,
  productTitle
}: {
  locale: Locale;
  defaultLocale: Locale;
  productLocalizedSeo?: unknown;
  libraryLocalizedSeo?: unknown;
  legacyProduct?: MediaSeoLegacyValues;
  legacyLibrary?: MediaSeoLegacyValues;
  productTitle: string;
}): ResolvedMediaSeo {
  const product = normalizeMediaLocalizedSeo(productLocalizedSeo);
  const library = normalizeMediaLocalizedSeo(libraryLocalizedSeo);
  const productLegacy = normalizeMediaSeoEntry(legacyProduct);
  const libraryLegacy = normalizeMediaSeoEntry(legacyLibrary);
  const fields = Object.keys(emptyEntry) as MediaSeoField[];
  const resolved = { ...emptyEntry };
  const sources = { alt: "", title: "", caption: "", description: "" } as Record<MediaSeoField, string>;

  const candidates = (field: MediaSeoField): Array<[string, string]> => [
    [`product:${locale}`, product[locale]?.[field] ?? ""],
    [`library:${locale}`, library[locale]?.[field] ?? ""],
    [`product:${defaultLocale}`, product[defaultLocale]?.[field] ?? ""],
    [`library:${defaultLocale}`, library[defaultLocale]?.[field] ?? ""],
    ["product:en", product.en?.[field] ?? ""],
    ["library:en", library.en?.[field] ?? ""],
    ["product:legacy", productLegacy[field]],
    ["library:legacy", libraryLegacy[field]],
    ...(field === "alt" ? [["product:title", clean(productTitle)] as [string, string]] : [])
  ];

  for (const field of fields) {
    const match = candidates(field).find(([, value]) => Boolean(value));
    resolved[field] = match?.[1] ?? "";
    sources[field] = match?.[0] ?? "empty";
  }

  return {
    ...resolved,
    sources,
    usesFallback: fields.some((field) => resolved[field] && sources[field] !== `product:${locale}`)
  };
}
