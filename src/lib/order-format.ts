import type { Locale } from "@/i18n/routing";
import { formatMoney, isCurrencyCode } from "@/lib/currency";

const intlLocales: Record<Locale, string> = {
  zh: "zh-CN",
  en: "en-US",
  es: "es-ES",
  fr: "fr-FR",
  ru: "ru-RU",
  ar: "ar-SA"
};

export function formatOrderAmount(
  amount: { toString: () => string } | string | number,
  currency: string,
  locale: Locale = "zh"
) {
  if (isCurrencyCode(currency)) return formatMoney(Number(amount), currency, locale);
  return new Intl.NumberFormat(intlLocales[locale], {
    style: "currency",
    currency
  }).format(Number(amount));
}

export function formatOrderDate(date: Date, locale: Locale = "zh") {
  return new Intl.DateTimeFormat(intlLocales[locale], {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}
