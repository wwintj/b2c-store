import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import { routing, type Locale } from "@/i18n/routing";
import {
  defaultHomepageContentSettings,
  homepageContentFieldLimits,
  homepageContentFields,
  homepageSectionKeys,
  type HomepageContentField,
  type HomepageContentLocale,
  type HomepageContentSettings,
  type HomepageSectionSettings,
  type LegacyHomepageContentSettings
} from "@/lib/homepage-content";
import { prisma } from "@/lib/prisma";

export const homepageContentSettingKey = "home_content_settings";

const legacyFields = [
  "eyebrow",
  "title",
  "description",
  "browseProducts",
  "contactButton",
  "contactTitle",
  "contactDescription",
  "servicesEyebrow",
  "servicesTitle",
  "servicesDescription"
] as const satisfies ReadonlyArray<keyof LegacyHomepageContentSettings>;

const legacyFieldMap: Partial<Record<HomepageContentField, keyof LegacyHomepageContentSettings>> = {
  heroEyebrow: "eyebrow",
  heroTitle: "title",
  heroDescription: "description",
  browseProductsButton: "browseProducts",
  contactButton: "contactButton",
  servicesEyebrow: "servicesEyebrow",
  servicesTitle: "servicesTitle",
  servicesDescription: "servicesDescription",
  contactCtaTitle: "contactTitle",
  contactCtaDescription: "contactDescription",
  contactCtaButton: "contactButton"
};


function objectRecord(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function text(value: unknown, limit: number) {
  return typeof value === "string"
    ? Array.from(value.trim()).slice(0, limit).join("").trim()
    : "";
}

function normalizeLegacy(record: Record<string, unknown> | null) {
  return Object.fromEntries(
    legacyFields.map((field) => [field, text(record?.[field], 1200)])
  ) as LegacyHomepageContentSettings;
}

function mergeLegacy(
  storedLegacy: LegacyHomepageContentSettings,
  flatLegacy: LegacyHomepageContentSettings
) {
  return Object.fromEntries(
    legacyFields.map((field) => [field, storedLegacy[field] || flatLegacy[field]])
  ) as LegacyHomepageContentSettings;
}

function normalizeLocale(value: unknown) {
  const record = objectRecord(value);
  return Object.fromEntries(
    homepageContentFields.map((field) => [
      field,
      text(record?.[field], homepageContentFieldLimits[field])
    ])
  ) as HomepageContentLocale;
}

export function normalizeHomepageContentSettings(
  value: Prisma.JsonValue | undefined
): HomepageContentSettings {
  const record = objectRecord(value);
  if (!record) return defaultHomepageContentSettings;
  const sections = objectRecord(record.sections);
  const locales = objectRecord(record.locales);
  const storedLegacy = normalizeLegacy(objectRecord(record.legacy));
  const flatLegacy = normalizeLegacy(record);

  return {
    version: 2,
    sections: Object.fromEntries(
      homepageSectionKeys.map((key) => [
        key,
        typeof sections?.[key] === "boolean"
          ? sections[key]
          : defaultHomepageContentSettings.sections[key]
      ])
    ) as HomepageSectionSettings,
    locales: Object.fromEntries(
      routing.locales.map((locale) => [locale, normalizeLocale(locales?.[locale])])
    ) as Record<Locale, HomepageContentLocale>,
    legacy: mergeLegacy(storedLegacy, flatLegacy)
  };
}

export function buildHomepageContentStorageValue(
  currentRaw: Prisma.JsonValue | undefined,
  sections: HomepageSectionSettings,
  locales: Record<Locale, HomepageContentLocale>
): Prisma.InputJsonValue {
  const record = objectRecord(currentRaw) ?? {};
  const current = normalizeHomepageContentSettings(currentRaw);
  const safeForwardFields = Object.fromEntries(
    Object.entries(record).filter(([key]) => !["__proto__", "prototype", "constructor"].includes(key))
  );

  return {
    ...safeForwardFields,
    version: 2,
    sections,
    locales,
    legacy: current.legacy
  } as Prisma.InputJsonValue;
}

export function resolveHomepageContentField(
  settings: HomepageContentSettings,
  locale: Locale,
  field: HomepageContentField,
  staticFallback: string
) {
  const legacyField = legacyFieldMap[field];
  return (
    settings.locales[locale][field]
    || settings.locales.en[field]
    || (legacyField ? settings.legacy[legacyField] : "")
    || staticFallback
  );
}

export function resolveHomepageContentLocale(
  settings: HomepageContentSettings,
  locale: Locale,
  staticFallbacks: HomepageContentLocale
) {
  return Object.fromEntries(
    homepageContentFields.map((field) => [
      field,
      resolveHomepageContentField(settings, locale, field, staticFallbacks[field])
    ])
  ) as HomepageContentLocale;
}

export function configuredHomepageContentLocales(locales: Record<Locale, HomepageContentLocale>) {
  return routing.locales.filter((locale) => (
    homepageContentFields.some((field) => Boolean(locales[locale][field]))
  ));
}

export async function getHomepageContentSettings() {
  noStore();
  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: homepageContentSettingKey },
      select: { value: true }
    });
    return normalizeHomepageContentSettings(setting?.value);
  } catch {
    return defaultHomepageContentSettings;
  }
}
