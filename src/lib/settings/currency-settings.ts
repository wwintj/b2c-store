import { unstable_noStore as noStore } from "next/cache";
import { cookies } from "next/headers";
import type { Prisma } from "@prisma/client";
import { currencyCookieName, isCurrencyCode, supportedCurrencyCodes, type CurrencyCode } from "@/lib/currency";
import { prisma } from "@/lib/prisma";

export type CurrencySettings = {
  baseCurrency: "USD";
  defaultCurrency: CurrencyCode;
  enabledCurrencies: CurrencyCode[];
  rates: Record<CurrencyCode, number>;
  updatedAt: string;
};

export const defaultCurrencySettings: CurrencySettings = {
  baseCurrency: "USD",
  defaultCurrency: "USD",
  enabledCurrencies: ["USD", "CNY", "EUR"],
  rates: { USD: 1, CNY: 7.2, EUR: 0.92, GBP: 0.79, HKD: 7.8, SGD: 1.35, JPY: 157, AUD: 1.52, CAD: 1.37, AED: 3.6725, SAR: 3.75, RUB: 90 },
  updatedAt: ""
};

export function normalizeCurrencySettings(value: Prisma.JsonValue | undefined): CurrencySettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) return defaultCurrencySettings;
  const record = value as Record<string, unknown>;
  const enabled = Array.isArray(record.enabledCurrencies)
    ? record.enabledCurrencies.filter(isCurrencyCode)
    : defaultCurrencySettings.enabledCurrencies;
  const rawRates = record.rates && typeof record.rates === "object" && !Array.isArray(record.rates)
    ? record.rates as Record<string, unknown>
    : {};
  const rates = { ...defaultCurrencySettings.rates };
  for (const code of supportedCurrencyCodes) {
    const rate = Number(rawRates[code]);
    if (Number.isFinite(rate) && rate > 0) rates[code] = rate;
  }
  rates.USD = 1;
  const defaultCurrency = isCurrencyCode(record.defaultCurrency) && enabled.includes(record.defaultCurrency)
    ? record.defaultCurrency
    : "USD";
  return {
    baseCurrency: "USD",
    defaultCurrency,
    enabledCurrencies: ["USD", ...enabled.filter((code) => code !== "USD")],
    rates,
    updatedAt: typeof record.updatedAt === "string" ? record.updatedAt : ""
  };
}

export async function getCurrencySettings() {
  noStore();
  try {
    const setting = await prisma.systemSetting.findUnique({ where: { key: "currency_settings" }, select: { value: true } });
    return normalizeCurrencySettings(setting?.value);
  } catch {
    return defaultCurrencySettings;
  }
}

export async function getCurrentCurrency(settings?: CurrencySettings) {
  const resolvedSettings = settings ?? await getCurrencySettings();
  const cookieStore = await cookies();
  const selected = cookieStore.get(currencyCookieName)?.value?.toUpperCase();
  return isCurrencyCode(selected) && resolvedSettings.enabledCurrencies.includes(selected)
    ? selected
    : resolvedSettings.defaultCurrency;
}
