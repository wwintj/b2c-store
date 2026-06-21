"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { applyCheckoutCoupon } from "@/lib/coupons/coupon-actions";
import type { Locale } from "@/i18n/routing";
import { formatMoneyFromMinor, isCurrencyCode } from "@/lib/currency";
import { calculateShipping } from "@/lib/shipping/calculate-shipping";
import type { ShippingSettings } from "@/lib/settings/shipping-settings";
import type { TaxSettings } from "@/lib/settings/tax-settings";
import { calculateTax } from "@/lib/tax/calculate-tax";
import { useSiteToast } from "@/components/site-toast";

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
  couponCode: string;
  applyCoupon: string;
  removeCoupon: string;
  discount: string;
  couponApplied: string;
  invalidCouponCode: string;
  couponInactive: string;
  couponNotStarted: string;
  couponExpired: string;
  minimumNotMet: string;
  usageLimitReached: string;
  perUserLimitReached: string;
  currencyMismatch: string;
};

function formatAmount(cents: bigint, currency: string, locale: Locale) {
  if (isCurrencyCode(currency)) return formatMoneyFromMinor(cents, currency, locale);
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
  messages,
  shippingConversionMultiplier = 1
}: {
  settings: ShippingSettings;
  taxSettings: TaxSettings;
  subtotalCents: string;
  currency: string;
  locale: Locale;
  items: Array<{ productType: string; subtotalCents: string }>;
  initialCountry: string;
  messages: SummaryMessages;
  shippingConversionMultiplier?: number;
}) {
  const [country, setCountry] = useState(initialCountry);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountCents: bigint;
  } | null>(null);
  const [isPending, startTransition] = useTransition();
  const { showToast } = useSiteToast();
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
    itemTypes: items.map((item) => item.productType),
    currency: isCurrencyCode(currency) ? currency : "USD",
    conversionMultiplier: shippingConversionMultiplier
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
  const discountCents = appliedCoupon
    ? appliedCoupon.discountCents > subtotal
      ? subtotal
      : appliedCoupon.discountCents
    : BigInt(0);
  const discountedTotal = total - discountCents > BigInt(0) ? total - discountCents : BigInt(0);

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

  function couponErrorMessage(error?: string) {
    if (error === "coupon_inactive") return messages.couponInactive;
    if (error === "coupon_not_started") return messages.couponNotStarted;
    if (error === "coupon_expired") return messages.couponExpired;
    if (error === "minimum_not_met") return messages.minimumNotMet;
    if (error === "usage_limit_reached") return messages.usageLimitReached;
    if (error === "per_user_limit_reached") return messages.perUserLimitReached;
    if (error === "currency_mismatch") return messages.currencyMismatch;
    return messages.invalidCouponCode;
  }

  function handleApplyCoupon() {
    const code = couponInput.trim();
    if (!code) {
      showToast({ type: "error", title: messages.invalidCouponCode });
      return;
    }

    startTransition(async () => {
      const email = document.querySelector<HTMLInputElement>('input[name="email"]')?.value ?? "";
      const formData = new FormData();
      formData.set("couponCode", code);
      formData.set("email", email);
      formData.set("subtotalCents", subtotal.toString());
      formData.set("shippingCents", calculation.shippingCents.toString());
      formData.set("taxCents", taxCalculation.taxCents.toString());
      formData.set("currency", currency);
      formData.set("locale", locale);

      const result = await applyCheckoutCoupon(formData);
      if (!result.valid) {
        setAppliedCoupon(null);
        showToast({ type: "error", title: couponErrorMessage(result.error) });
        return;
      }

      setAppliedCoupon({
        code: result.code,
        discountCents: BigInt(result.discountCents ?? "0")
      });
      setCouponInput(result.code);
      showToast({
        type: "success",
        title: messages.couponApplied,
        description: `-${result.formattedDiscount}`
      });
    });
  }

  function handleRemoveCoupon() {
    setAppliedCoupon(null);
    setCouponInput("");
  }

  return (
    <div className="mt-6 space-y-2 border-t pt-4 text-sm">
      <input
        type="hidden"
        name="couponCode"
        value={appliedCoupon?.code ?? ""}
        form="checkout-order-form"
      />
      <div className="space-y-2 pb-4">
        <label className="text-sm font-medium" htmlFor="coupon-code">
          {messages.couponCode}
        </label>
        <div className="flex gap-2">
          <input
            id="coupon-code"
            value={couponInput}
            onChange={(event) => {
              setCouponInput(event.target.value);
              if (appliedCoupon) {
                setAppliedCoupon(null);
              }
            }}
            className="h-10 min-w-0 flex-1 rounded-md border bg-background px-3 text-sm"
          />
          {appliedCoupon ? (
            <button
              type="button"
              onClick={handleRemoveCoupon}
              className="h-10 rounded-md border px-3 text-sm font-medium hover:bg-muted"
            >
              {messages.removeCoupon}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleApplyCoupon}
              disabled={isPending}
              className="h-10 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending ? "..." : messages.applyCoupon}
            </button>
          )}
        </div>
      </div>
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
      {discountCents > BigInt(0) ? (
        <div className="flex justify-between text-green-700">
          <span>
            {messages.discount}
            {appliedCoupon ? ` (${appliedCoupon.code})` : ""}
          </span>
          <span>-{formatAmount(discountCents, currency, locale)}</span>
        </div>
      ) : null}
      <div className="flex justify-between border-t pt-3 text-base font-semibold">
        <span>{messages.total}</span>
        <span>{formatAmount(discountedTotal, currency, locale)}</span>
      </div>
    </div>
  );
}
