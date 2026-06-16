import { countryCallingCodes } from "@/lib/country-calling-codes";
import type { TaxCountryRate, TaxSettings } from "@/lib/settings/tax-settings";

export type TaxableItem = {
  productType?: string | null;
  subtotalCents: bigint;
};

export type TaxCalculationInput = {
  settings: TaxSettings;
  items: TaxableItem[];
  shippingCents: bigint;
  shippingCountry?: string;
};

export type TaxCalculationResult = {
  taxCents: bigint;
  taxRate: number;
  pricesIncludeTax: boolean;
  taxableBaseCents: bigint;
  matchedCountryRate?: TaxCountryRate;
};

function normalizeText(value: string) {
  return value.trim().toLowerCase();
}

function normalizeProductType(value: string | null | undefined) {
  const normalized = String(value ?? "").toLowerCase();
  if (normalized === "digital" || normalized === "service") {
    return normalized;
  }

  return "physical";
}

function rateToBasisPoints(rate: number) {
  return BigInt(Math.max(0, Math.round(rate * 100)));
}

function roundedDivide(numerator: bigint, denominator: bigint) {
  if (denominator <= BigInt(0)) {
    return BigInt(0);
  }

  return (numerator + denominator / BigInt(2)) / denominator;
}

function itemIsTaxable(type: string | null | undefined, settings: TaxSettings) {
  const normalized = normalizeProductType(type);
  if (normalized === "digital") {
    return settings.taxDigitalProducts;
  }
  if (normalized === "service") {
    return settings.taxServiceProducts;
  }
  return settings.taxPhysicalProducts;
}

function findCountryRate(settings: TaxSettings, shippingCountry?: string) {
  const country = normalizeText(shippingCountry ?? "");
  if (!country) {
    return undefined;
  }

  const countryOption = countryCallingCodes.find((item) =>
    normalizeText(item.iso2) === country ||
    normalizeText(item.nameEn) === country ||
    normalizeText(item.nameZh) === country
  );
  const countryCode = countryOption?.iso2 ? normalizeText(countryOption.iso2) : "";

  return settings.countryRates.find((rate) => (
    normalizeText(rate.countryCode) === country ||
    (countryCode ? normalizeText(rate.countryCode) === countryCode : false) ||
    normalizeText(rate.countryName) === country
  ));
}

export function calculateTax({
  settings,
  items,
  shippingCents,
  shippingCountry
}: TaxCalculationInput): TaxCalculationResult {
  if (!settings.enabled) {
    return {
      taxCents: BigInt(0),
      taxRate: 0,
      pricesIncludeTax: settings.pricesIncludeTax,
      taxableBaseCents: BigInt(0)
    };
  }

  const matchedCountryRate = findCountryRate(settings, shippingCountry);
  const taxRate = matchedCountryRate?.taxRate ?? settings.defaultTaxRate;
  const taxRateBasisPoints = rateToBasisPoints(taxRate);
  const taxableProductSubtotal = items
    .filter((item) => itemIsTaxable(item.productType, settings))
    .reduce((sum, item) => sum + item.subtotalCents, BigInt(0));
  const taxableBaseCents = taxableProductSubtotal + (settings.taxShipping ? shippingCents : BigInt(0));

  if (taxRateBasisPoints <= BigInt(0) || taxableBaseCents <= BigInt(0)) {
    return {
      taxCents: BigInt(0),
      taxRate,
      pricesIncludeTax: settings.pricesIncludeTax,
      taxableBaseCents,
      matchedCountryRate
    };
  }

  const taxCents = settings.pricesIncludeTax
    ? roundedDivide(taxableBaseCents * taxRateBasisPoints, BigInt(10000) + taxRateBasisPoints)
    : roundedDivide(taxableBaseCents * taxRateBasisPoints, BigInt(10000));

  return {
    taxCents,
    taxRate,
    pricesIncludeTax: settings.pricesIncludeTax,
    taxableBaseCents,
    matchedCountryRate
  };
}
