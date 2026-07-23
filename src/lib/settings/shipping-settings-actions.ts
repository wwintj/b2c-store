"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { prisma } from "@/lib/prisma";
import type { ShippingCountryRate, ShippingSettings } from "@/lib/settings/shipping-settings";

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function bool(formData: FormData, key: string) {
  return text(formData.get(key)) === "true";
}

function nonNegativeAmount(value: FormDataEntryValue | null) {
  const parsed = Number(text(value));
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
}

function parseCountryRates(value: string) {
  if (!value) {
    return [] as ShippingCountryRate[];
  }

  const parsed = JSON.parse(value) as unknown;
  if (!Array.isArray(parsed)) {
    throw new Error("invalid_country_rates");
  }

  const seen = new Set<string>();
  const rates: ShippingCountryRate[] = [];

  for (const item of parsed) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new Error("invalid_country_rates");
    }

    const record = item as Record<string, unknown>;
    const countryCode = String(record.countryCode ?? "").trim().toUpperCase();
    const countryName = String(record.countryName ?? "").trim();
    const shippingAmount = Number(record.shippingAmount);
    const thresholdInput = record.freeShippingThreshold;
    const freeShippingThreshold =
      thresholdInput === "" || thresholdInput === null || typeof thresholdInput === "undefined"
        ? null
        : Number(thresholdInput);

    if (!countryCode || !countryName || !Number.isFinite(shippingAmount) || shippingAmount < 0) {
      throw new Error("invalid_country_rates");
    }

    if (freeShippingThreshold !== null && (!Number.isFinite(freeShippingThreshold) || freeShippingThreshold < 0)) {
      throw new Error("invalid_country_rates");
    }

    if (seen.has(countryCode)) {
      throw new Error("duplicate_country_rate");
    }
    seen.add(countryCode);

    rates.push({
      countryCode,
      countryName,
      shippingAmount,
      freeShippingThreshold
    });
  }

  return rates;
}

export async function updateShippingSettings(formData: FormData) {
  await requireSuperAdmin("/admin/shipping");

  const currency = (text(formData.get("currency")) || "USD").toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) {
    return { ok: false, error: "invalid_currency" };
  }

  let countryRates: ShippingCountryRate[] = [];
  try {
    countryRates = parseCountryRates(text(formData.get("countryRatesJson")));
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "invalid_country_rates"
    };
  }

  const settings: ShippingSettings = {
    enabled: bool(formData, "enabled"),
    currency,
    defaultShippingAmount: nonNegativeAmount(formData.get("defaultShippingAmount")),
    freeShippingEnabled: bool(formData, "freeShippingEnabled"),
    freeShippingThreshold: nonNegativeAmount(formData.get("freeShippingThreshold")),
    digitalProductsFreeShipping: bool(formData, "digitalProductsFreeShipping"),
    serviceProductsFreeShipping: bool(formData, "serviceProductsFreeShipping"),
    countryRates
  };

  await prisma.systemSetting.upsert({
    where: { key: "shipping.settings" },
    update: {
      value: settings,
      description: "Controls storefront shipping calculation settings."
    },
    create: {
      key: "shipping.settings",
      value: settings,
      description: "Controls storefront shipping calculation settings."
    }
  });

  revalidatePath("/admin/shipping");
  revalidatePath("/checkout");
  revalidatePath("/cart");

  await writeAuditLog({
    action: "update_shipping_settings",
    entityType: "settings",
    entityId: "shipping.settings",
    entityLabel: "配送设置",
    after: settings
  });

  return { ok: true };
}
