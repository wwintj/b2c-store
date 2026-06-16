import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type ShippingCountryRate = {
  countryCode: string;
  countryName: string;
  shippingAmount: number;
  freeShippingThreshold: number | null;
};

export type ShippingSettings = {
  enabled: boolean;
  currency: string;
  defaultShippingAmount: number;
  freeShippingEnabled: boolean;
  freeShippingThreshold: number;
  digitalProductsFreeShipping: boolean;
  serviceProductsFreeShipping: boolean;
  countryRates: ShippingCountryRate[];
};

export const defaultShippingSettings: ShippingSettings = {
  enabled: false,
  currency: "USD",
  defaultShippingAmount: 0,
  freeShippingEnabled: false,
  freeShippingThreshold: 0,
  digitalProductsFreeShipping: true,
  serviceProductsFreeShipping: true,
  countryRates: []
};

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function readNonNegativeNumber(value: unknown, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : fallback;
}

function normalizeCountryRates(value: unknown): ShippingCountryRate[] {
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

      const freeShippingThreshold = record.freeShippingThreshold === null || record.freeShippingThreshold === ""
        ? null
        : readNonNegativeNumber(record.freeShippingThreshold);

      return {
        countryCode,
        countryName,
        shippingAmount: readNonNegativeNumber(record.shippingAmount),
        freeShippingThreshold
      } satisfies ShippingCountryRate;
    })
    .filter((item): item is ShippingCountryRate => Boolean(item));
}

export function normalizeShippingSettings(value: Prisma.JsonValue | undefined): ShippingSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return defaultShippingSettings;
  }

  const record = value as Record<string, unknown>;

  return {
    enabled: typeof record.enabled === "boolean" ? record.enabled : defaultShippingSettings.enabled,
    currency: readString(record.currency).toUpperCase() || defaultShippingSettings.currency,
    defaultShippingAmount: readNonNegativeNumber(record.defaultShippingAmount),
    freeShippingEnabled:
      typeof record.freeShippingEnabled === "boolean"
        ? record.freeShippingEnabled
        : defaultShippingSettings.freeShippingEnabled,
    freeShippingThreshold: readNonNegativeNumber(record.freeShippingThreshold),
    digitalProductsFreeShipping:
      typeof record.digitalProductsFreeShipping === "boolean"
        ? record.digitalProductsFreeShipping
        : defaultShippingSettings.digitalProductsFreeShipping,
    serviceProductsFreeShipping:
      typeof record.serviceProductsFreeShipping === "boolean"
        ? record.serviceProductsFreeShipping
        : defaultShippingSettings.serviceProductsFreeShipping,
    countryRates: normalizeCountryRates(record.countryRates)
  };
}

export async function getShippingSettings() {
  noStore();

  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: "shipping.settings" }
    });

    return normalizeShippingSettings(setting?.value);
  } catch {
    return defaultShippingSettings;
  }
}
