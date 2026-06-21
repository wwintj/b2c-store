import type { ShippingCountryRate, ShippingSettings } from "@/lib/settings/shipping-settings";
import { countryCallingCodes } from "@/lib/country-calling-codes";
import { currencyMinorFactor, type CurrencyCode } from "@/lib/currency";

export type ShippingProductType = "physical" | "digital" | "service";

export type ShippingCalculationInput = {
  settings: ShippingSettings;
  subtotalCents: bigint;
  shippingCountry?: string;
  itemTypes: Array<string | null | undefined>;
  currency?: CurrencyCode;
  conversionMultiplier?: number;
};

export type ShippingCalculationResult = {
  requiresShipping: boolean;
  shippingCents: bigint;
  reason: "disabled" | "not_required" | "free_shipping" | "country_rate" | "default_rate";
  matchedCountryRate?: ShippingCountryRate;
};

function amountToMinor(amount: number, currency: CurrencyCode, multiplier: number) {
  return BigInt(Math.max(0, Math.round(amount * multiplier * currencyMinorFactor(currency))));
}

function normalizeText(value: string) {
  return value.trim().toLowerCase();
}

function normalizeProductType(value: string | null | undefined): ShippingProductType {
  const normalized = String(value ?? "").toLowerCase();
  if (normalized === "digital" || normalized === "service") {
    return normalized;
  }

  return "physical";
}

function findCountryRate(settings: ShippingSettings, shippingCountry?: string) {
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

  return settings.countryRates.find((rate) => {
    return (
      normalizeText(rate.countryCode) === country ||
      (countryCode ? normalizeText(rate.countryCode) === countryCode : false) ||
      normalizeText(rate.countryName) === country
    );
  });
}

export function orderRequiresShipping(
  itemTypes: Array<string | null | undefined>,
  settings: Pick<ShippingSettings, "digitalProductsFreeShipping" | "serviceProductsFreeShipping">
) {
  const normalizedTypes = itemTypes.length
    ? itemTypes.map(normalizeProductType)
    : ["physical"];

  return normalizedTypes.some((type) => {
    if (type === "digital") {
      return !settings.digitalProductsFreeShipping;
    }
    if (type === "service") {
      return !settings.serviceProductsFreeShipping;
    }
    return true;
  });
}

export function calculateShipping({
  settings,
  subtotalCents,
  shippingCountry,
  itemTypes,
  currency = "USD",
  conversionMultiplier = 1
}: ShippingCalculationInput): ShippingCalculationResult {
  if (!settings.enabled) {
    return {
      requiresShipping: false,
      shippingCents: BigInt(0),
      reason: "disabled"
    };
  }

  if (!orderRequiresShipping(itemTypes, settings)) {
    return {
      requiresShipping: false,
      shippingCents: BigInt(0),
      reason: "not_required"
    };
  }

  const matchedCountryRate = findCountryRate(settings, shippingCountry);
  const shippingCents = amountToMinor(matchedCountryRate?.shippingAmount ?? settings.defaultShippingAmount, currency, conversionMultiplier);
  const thresholdAmount = matchedCountryRate?.freeShippingThreshold ?? (
    settings.freeShippingEnabled ? settings.freeShippingThreshold : 0
  );
  const thresholdCents = amountToMinor(thresholdAmount, currency, conversionMultiplier);

  if (thresholdCents > BigInt(0) && subtotalCents >= thresholdCents) {
    return {
      requiresShipping: true,
      shippingCents: BigInt(0),
      reason: "free_shipping",
      matchedCountryRate
    };
  }

  return {
    requiresShipping: true,
    shippingCents,
    reason: matchedCountryRate ? "country_rate" : "default_rate",
    matchedCountryRate
  };
}
