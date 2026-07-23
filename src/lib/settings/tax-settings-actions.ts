"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { prisma } from "@/lib/prisma";
import type { TaxCountryRate, TaxSettings } from "@/lib/settings/tax-settings";

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function bool(formData: FormData, key: string) {
  return text(formData.get(key)) === "true";
}

function nonNegativeRate(value: FormDataEntryValue | null) {
  const parsed = Number(text(value));
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
}

function parseCountryRates(value: string) {
  if (!value) {
    return [] as TaxCountryRate[];
  }

  const parsed = JSON.parse(value) as unknown;
  if (!Array.isArray(parsed)) {
    throw new Error("invalid_country_rates");
  }

  const seen = new Set<string>();
  const rates: TaxCountryRate[] = [];

  for (const item of parsed) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new Error("invalid_country_rates");
    }

    const record = item as Record<string, unknown>;
    const countryCode = String(record.countryCode ?? "").trim().toUpperCase();
    const countryName = String(record.countryName ?? "").trim();
    const taxRate = Number(record.taxRate);

    if (!countryCode || !countryName || !Number.isFinite(taxRate) || taxRate < 0) {
      throw new Error("invalid_country_rates");
    }

    if (seen.has(countryCode)) {
      throw new Error("duplicate_country_rate");
    }
    seen.add(countryCode);

    rates.push({
      countryCode,
      countryName,
      taxRate
    });
  }

  return rates;
}

export async function updateTaxSettings(formData: FormData) {
  await requireSuperAdmin("/admin/tax");

  const currency = (text(formData.get("currency")) || "USD").toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) {
    return { ok: false, error: "invalid_currency" };
  }

  let countryRates: TaxCountryRate[] = [];
  try {
    countryRates = parseCountryRates(text(formData.get("countryRatesJson")));
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "invalid_country_rates"
    };
  }

  const settings: TaxSettings = {
    enabled: bool(formData, "enabled"),
    currency,
    defaultTaxRate: nonNegativeRate(formData.get("defaultTaxRate")),
    pricesIncludeTax: bool(formData, "pricesIncludeTax"),
    taxShipping: bool(formData, "taxShipping"),
    taxPhysicalProducts: bool(formData, "taxPhysicalProducts"),
    taxDigitalProducts: bool(formData, "taxDigitalProducts"),
    taxServiceProducts: bool(formData, "taxServiceProducts"),
    countryRates
  };

  await prisma.systemSetting.upsert({
    where: { key: "tax.settings" },
    update: {
      value: settings,
      description: "Controls storefront tax calculation settings."
    },
    create: {
      key: "tax.settings",
      value: settings,
      description: "Controls storefront tax calculation settings."
    }
  });

  revalidatePath("/admin/tax");
  revalidatePath("/checkout");
  revalidatePath("/cart");

  await writeAuditLog({
    action: "update_tax_settings",
    entityType: "settings",
    entityId: "tax.settings",
    entityLabel: "税费设置",
    after: settings
  });

  return { ok: true };
}
