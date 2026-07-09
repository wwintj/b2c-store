import type { Prisma } from "@prisma/client";
import { routing, type Locale } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";
import { isBuiltInLocale, type BuiltInLocale } from "@/lib/site-languages";

export const siteLanguageSettingsKey = "site_language_settings";

export type SiteLanguageSettings = {
  defaultLocale: BuiltInLocale;
  enabledLocales: BuiltInLocale[];
  updatedAt?: string;
};

export const defaultSiteLanguageSettings: SiteLanguageSettings = {
  defaultLocale: routing.defaultLocale,
  enabledLocales: [...routing.locales]
};

function uniqueBuiltInLocales(values: unknown): BuiltInLocale[] {
  if (!Array.isArray(values)) return [];
  const result: BuiltInLocale[] = [];
  for (const value of values) {
    if (isBuiltInLocale(value) && !result.includes(value)) result.push(value);
  }
  return result;
}

export function normalizeSiteLanguageSettings(value: Prisma.JsonValue | undefined): SiteLanguageSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) return defaultSiteLanguageSettings;
  const record = value as Record<string, unknown>;
  const enabledLocales = uniqueBuiltInLocales(record.enabledLocales);
  if (!enabledLocales.length) return defaultSiteLanguageSettings;
  const defaultLocale = isBuiltInLocale(record.defaultLocale) && enabledLocales.includes(record.defaultLocale)
    ? record.defaultLocale
    : enabledLocales[0];

  return {
    defaultLocale,
    enabledLocales,
    updatedAt: typeof record.updatedAt === "string" ? record.updatedAt : undefined
  };
}

export async function getSiteLanguageSettings() {
  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: siteLanguageSettingsKey },
      select: { value: true }
    });
    return normalizeSiteLanguageSettings(setting?.value);
  } catch {
    return defaultSiteLanguageSettings;
  }
}

export function isLocaleEnabled(locale: Locale, settings: SiteLanguageSettings) {
  return settings.enabledLocales.includes(locale);
}

export function resolveEnabledLocale(locale: Locale, settings: SiteLanguageSettings): Locale {
  return isLocaleEnabled(locale, settings) ? locale : settings.defaultLocale;
}
