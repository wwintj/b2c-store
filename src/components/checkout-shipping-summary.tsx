"use client";

import { useEffect, useMemo, useState } from "react";
import type { Locale } from "@/i18n/routing";
import { calculateShipping } from "@/lib/shipping/calculate-shipping";
import type { ShippingSettings } from "@/lib/settings/shipping-settings";
import type { TaxSettings } from "@/lib/settings/tax-settings";
import { calculateTax } from "@/lib/tax/calculate-tax";

type SummaryMessages = {
  subtotal: string;
  shipping: string;
  tax: string;
  total: string;
  freeShipping: string;
  noShippingRequired: string;
  taxIncluded: string;
  noTax: string;
  notCalculated: string;
};

function formatAmount(cents: bigint, currency: string, locale: Locale) {
  const localeMap: Record<Locale, string> = {
    zh: "zh-CN",
    en: "en-US",
    es: "es-ES",
    fr: "fr-FR",
    ru: "ru-RU",
    ar: "ar-SA"
  };

  return new Intl.NumberFormat(localeMap[locale], {
    style: "currency",
    currency
  }).format(Number(cents) / 100);
}

export function CheckoutShippingSummary({
  settings,
  taxSettings,
  subtotalCents,
  currency,
  locale,
  items,
  initialCountry,
  messages
}: {
  settings: ShippingSettings;
  taxSettings: TaxSettings;
  subtotalCents: string;
  currency: string;
  locale: Locale;
  items: Array<{ productType: string; subtotalCents: string }>;
  initialCountry: string;
  messages: SummaryMessages;
}) {
  const [country, setCountry] = useState(initialCountry);
  const subtotal = useMemo(() => BigInt(subtotalCents), [subtotalCents]);
  const taxableItems = useMemo(
    () => items.map((item) => ({
      productType: item.productType,
      subtotalCents: BigInt(item.subtotalCents)
    })),
    [items]
  );
  const calculation = calculateShipping({
    settings,
    subtotalCents: subtotal,
    shippingCountry: country,
    itemTypes: items.map((item) => item.productType)
  });
  const taxCalculation = calculateTax({
    settings: taxSettings,
    items: taxableItems,
    shippingCents: calculation.shippingCents,
    shippingCountry: country
  });
  const total = subtotal + calculation.shippingCents + (
    taxCalculation.pricesIncludeTax ? BigInt(0) : taxCalculation.taxCents
  );

  useEffect(() => {
    const select = document.querySelector<HTMLSelectElement>('select[name="shippingCountry"]');
    if (!select) {
      return;
    }

    const handleChange = () => setCountry(select.value);
    handleChange();
    select.addEventListener("change", handleChange);
    return () => select.removeEventListener("change", handleChange);
  }, []);

  const shippingLabel = !calculation.requiresShipping
    ? messages.noShippingRequired
    : calculation.shippingCents === BigInt(0)
      ? messages.freeShipping
      : formatAmount(calculation.shippingCents, currency, locale);
  const taxLabel = taxCalculation.taxCents === BigInt(0)
    ? messages.noTax
    : taxCalculation.pricesIncludeTax
      ? `${formatAmount(taxCalculation.taxCents, currency, locale)} (${messages.taxIncluded})`
      : formatAmount(taxCalculation.taxCents, currency, locale);

  return (
    <div className="mt-6 space-y-2 border-t pt-4 text-sm">
      <div className="flex justify-between">
        <span>{messages.subtotal}</span>
        <span>{formatAmount(subtotal, currency, locale)}</span>
      </div>
      <div className="flex justify-between">
        <span>{messages.shipping}</span>
        <span>{shippingLabel}</span>
      </div>
      <div className="flex justify-between">
        <span>{messages.tax}</span>
        <span>{taxLabel}</span>
      </div>
      <div className="flex justify-between border-t pt-3 text-base font-semibold">
        <span>{messages.total}</span>
        <span>{formatAmount(total, currency, locale)}</span>
      </div>
    </div>
  );
}
