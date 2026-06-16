"use client";

import { useEffect, useMemo, useState } from "react";
import type { Locale } from "@/i18n/routing";
import { calculateShipping } from "@/lib/shipping/calculate-shipping";
import type { ShippingSettings } from "@/lib/settings/shipping-settings";

type SummaryMessages = {
  subtotal: string;
  shipping: string;
  tax: string;
  total: string;
  freeShipping: string;
  noShippingRequired: string;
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
  subtotalCents,
  currency,
  locale,
  itemTypes,
  initialCountry,
  messages
}: {
  settings: ShippingSettings;
  subtotalCents: string;
  currency: string;
  locale: Locale;
  itemTypes: string[];
  initialCountry: string;
  messages: SummaryMessages;
}) {
  const [country, setCountry] = useState(initialCountry);
  const subtotal = useMemo(() => BigInt(subtotalCents), [subtotalCents]);
  const calculation = calculateShipping({
    settings,
    subtotalCents: subtotal,
    shippingCountry: country,
    itemTypes
  });
  const total = subtotal + calculation.shippingCents;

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
        <span>{messages.notCalculated}</span>
      </div>
      <div className="flex justify-between border-t pt-3 text-base font-semibold">
        <span>{messages.total}</span>
        <span>{formatAmount(total, currency, locale)}</span>
      </div>
    </div>
  );
}
