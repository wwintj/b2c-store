export const routing = {
  locales: ["zh", "en", "es", "fr", "ru", "ar"],
  defaultLocale: "en"
} as const;

export type Locale = (typeof routing.locales)[number];

export const localeCookieName = "NEXT_LOCALE";

export function isLocale(value: string | undefined): value is Locale {
  return routing.locales.includes(value as Locale);
}
