import { routing, type Locale } from "@/i18n/routing";

export type BuiltInLocale = Locale;
export type LocaleDirection = "ltr" | "rtl";

export type SiteLocaleConfig = {
  code: BuiltInLocale;
  label: string;
  nativeLabel: string;
  flag: string;
  direction: LocaleDirection;
  defaultCurrency: "USD" | "CNY" | "EUR" | "RUB" | "SAR";
};

export const builtInLocales: SiteLocaleConfig[] = [
  { code: "en", label: "English", nativeLabel: "English", flag: "🇺🇸", direction: "ltr", defaultCurrency: "USD" },
  { code: "zh", label: "Chinese", nativeLabel: "中文", flag: "🇨🇳", direction: "ltr", defaultCurrency: "CNY" },
  { code: "es", label: "Spanish", nativeLabel: "Español", flag: "🇪🇸", direction: "ltr", defaultCurrency: "EUR" },
  { code: "fr", label: "French", nativeLabel: "Français", flag: "🇫🇷", direction: "ltr", defaultCurrency: "EUR" },
  { code: "ru", label: "Russian", nativeLabel: "Русский", flag: "🇷🇺", direction: "ltr", defaultCurrency: "RUB" },
  { code: "ar", label: "Arabic", nativeLabel: "العربية", flag: "🇸🇦", direction: "rtl", defaultCurrency: "SAR" }
];

export const builtInLocaleCodes = routing.locales;

export function isBuiltInLocale(value: unknown): value is BuiltInLocale {
  return typeof value === "string" && builtInLocaleCodes.includes(value as BuiltInLocale);
}

export function getLocaleConfig(locale: BuiltInLocale) {
  return builtInLocales.find((item) => item.code === locale) ?? builtInLocales[0];
}
