import type { Locale } from "@/i18n/routing";

export const supportedCurrencyCodes = [
  "USD", "CNY", "EUR", "GBP", "HKD", "SGD", "JPY", "AUD", "CAD", "AED", "SAR", "RUB"
] as const;

export type CurrencyCode = (typeof supportedCurrencyCodes)[number];
export type PriceSource = "manual" | "exchange_rate" | "base";

export const currencyCookieName = "b2c_currency";

export const currencyDefinitions: Record<CurrencyCode, { name: string; symbol: string; precision: number }> = {
  USD: { name: "US Dollar", symbol: "$", precision: 2 },
  CNY: { name: "Chinese Yuan", symbol: "¥", precision: 2 },
  EUR: { name: "Euro", symbol: "€", precision: 2 },
  GBP: { name: "British Pound", symbol: "£", precision: 2 },
  HKD: { name: "Hong Kong Dollar", symbol: "HK$", precision: 2 },
  SGD: { name: "Singapore Dollar", symbol: "S$", precision: 2 },
  JPY: { name: "Japanese Yen", symbol: "¥", precision: 0 },
  AUD: { name: "Australian Dollar", symbol: "A$", precision: 2 },
  CAD: { name: "Canadian Dollar", symbol: "C$", precision: 2 },
  AED: { name: "UAE Dirham", symbol: "AED", precision: 2 },
  SAR: { name: "Saudi Riyal", symbol: "SAR", precision: 2 },
  RUB: { name: "Russian Ruble", symbol: "₽", precision: 2 }
};

const localeMap: Record<Locale, string> = {
  zh: "zh-CN", en: "en-US", es: "es-ES", fr: "fr-FR", ru: "ru-RU", ar: "ar-SA"
};

export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return typeof value === "string" && supportedCurrencyCodes.includes(value.toUpperCase() as CurrencyCode);
}

export function currencyMinorFactor(currency: CurrencyCode) {
  return 10 ** currencyDefinitions[currency].precision;
}

export function parseMoneyToMinor(value: string, currency: CurrencyCode): bigint | null {
  if (!value.trim()) return null;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) return null;
  return BigInt(Math.round(amount * currencyMinorFactor(currency)));
}

export function minorToMajor(amountMinor: bigint | number, currency: CurrencyCode) {
  return Number(amountMinor) / currencyMinorFactor(currency);
}

export function formatMoney(amount: number, currency: CurrencyCode, locale: Locale = "zh") {
  const precision = currencyDefinitions[currency].precision;
  return new Intl.NumberFormat(localeMap[locale], {
    style: "currency",
    currency,
    minimumFractionDigits: precision,
    maximumFractionDigits: precision
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatMoneyFromMinor(amountMinor: bigint | number, currency: CurrencyCode, locale: Locale = "zh") {
  return formatMoney(minorToMajor(amountMinor, currency), currency, locale);
}

export function readPriceOverrides(metadata: unknown): Partial<Record<CurrencyCode, bigint>> {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return {};
  const value = (metadata as Record<string, unknown>).priceOverridesMinor;
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: Partial<Record<CurrencyCode, bigint>> = {};
  for (const [code, raw] of Object.entries(value)) {
    if (!isCurrencyCode(code)) continue;
    try {
      const amount = BigInt(String(raw));
      if (amount >= BigInt(0)) result[code] = amount;
    } catch {
      // Ignore malformed legacy metadata.
    }
  }
  return result;
}

export function getProductPriceForCurrency({
  basePriceCents,
  metadata,
  currency,
  rates
}: {
  basePriceCents: bigint | number;
  metadata?: unknown;
  currency: CurrencyCode;
  rates: Partial<Record<CurrencyCode, number>>;
}) {
  const baseMinor = BigInt(basePriceCents);
  if (currency === "USD") {
    return { currency, amountMinor: baseMinor, source: "base" as PriceSource, baseCurrency: "USD" as const, baseAmountMinor: baseMinor, exchangeRate: 1 };
  }
  const override = readPriceOverrides(metadata)[currency];
  if (typeof override === "bigint") {
    return { currency, amountMinor: override, source: "manual" as PriceSource, baseCurrency: "USD" as const, baseAmountMinor: baseMinor, exchangeRate: rates[currency] };
  }
  const rate = rates[currency];
  if (typeof rate === "number" && Number.isFinite(rate) && rate > 0) {
    const targetMinor = Math.round((Number(baseMinor) / 100) * rate * currencyMinorFactor(currency));
    return { currency, amountMinor: BigInt(targetMinor), source: "exchange_rate" as PriceSource, baseCurrency: "USD" as const, baseAmountMinor: baseMinor, exchangeRate: rate };
  }
  return { currency: "USD" as const, amountMinor: baseMinor, source: "base" as PriceSource, baseCurrency: "USD" as const, baseAmountMinor: baseMinor, exchangeRate: 1 };
}

export function getCurrencyConversionMultiplier(
  from: CurrencyCode,
  to: CurrencyCode,
  rates: Partial<Record<CurrencyCode, number>>
) {
  if (from === to) return 1;
  const fromRate = from === "USD" ? 1 : rates[from];
  const toRate = to === "USD" ? 1 : rates[to];
  return typeof fromRate === "number" && fromRate > 0 && typeof toRate === "number" && toRate > 0
    ? toRate / fromRate
    : 0;
}
