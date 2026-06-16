import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type TaxCountryRate = {
  countryCode: string;
  countryName: string;
  taxRate: number;
};

export type TaxSettings = {
  enabled: boolean;
  currency: string;
  defaultTaxRate: number;
  pricesIncludeTax: boolean;
  taxShipping: boolean;
  taxPhysicalProducts: boolean;
  taxDigitalProducts: boolean;
  taxServiceProducts: boolean;
  countryRates: TaxCountryRate[];
};

export const defaultTaxSettings: TaxSettings = {
  enabled: false,
  currency: "USD",
  defaultTaxRate: 0,
  pricesIncludeTax: false,
  taxShipping: false,
  taxPhysicalProducts: true,
  taxDigitalProducts: true,
  taxServiceProducts: false,
  countryRates: []
};

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function readNonNegativeNumber(value: unknown, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : fallback;
}

function normalizeCountryRates(value: unknown): TaxCountryRate[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        return null;
      }

      const record = item as Record<string, unknown>;
      const countryCode = readString(record.countryCode).toUpperCase();
      const countryName = readString(record.countryName);
      if (!countryCode || !countryName) {
        return null;
      }

      return {
        countryCode,
        countryName,
        taxRate: readNonNegativeNumber(record.taxRate)
      } satisfies TaxCountryRate;
    })
    .filter((item): item is TaxCountryRate => Boolean(item));
}

export function normalizeTaxSettings(value: Prisma.JsonValue | undefined): TaxSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return defaultTaxSettings;
  }

  const record = value as Record<string, unknown>;

  return {
    enabled: typeof record.enabled === "boolean" ? record.enabled : defaultTaxSettings.enabled,
    currency: readString(record.currency).toUpperCase() || defaultTaxSettings.currency,
    defaultTaxRate: readNonNegativeNumber(record.defaultTaxRate),
    pricesIncludeTax:
      typeof record.pricesIncludeTax === "boolean"
        ? record.pricesIncludeTax
        : defaultTaxSettings.pricesIncludeTax,
    taxShipping:
      typeof record.taxShipping === "boolean"
        ? record.taxShipping
        : defaultTaxSettings.taxShipping,
    taxPhysicalProducts:
      typeof record.taxPhysicalProducts === "boolean"
        ? record.taxPhysicalProducts
        : defaultTaxSettings.taxPhysicalProducts,
    taxDigitalProducts:
      typeof record.taxDigitalProducts === "boolean"
        ? record.taxDigitalProducts
        : defaultTaxSettings.taxDigitalProducts,
    taxServiceProducts:
      typeof record.taxServiceProducts === "boolean"
        ? record.taxServiceProducts
        : defaultTaxSettings.taxServiceProducts,
    countryRates: normalizeCountryRates(record.countryRates)
  };
}

export async function getTaxSettings() {
  noStore();

  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: "tax.settings" }
    });

    return normalizeTaxSettings(setting?.value);
  } catch {
    return defaultTaxSettings;
  }
}
