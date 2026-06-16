"use server";

import { auth } from "@/auth";
import type { Locale } from "@/i18n/routing";
import {
  validateCouponForCheckout
} from "@/lib/coupons/coupon-service";
import { formatOrderAmount } from "@/lib/order-format";

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function cents(value: FormDataEntryValue | null) {
  try {
    return BigInt(String(value ?? "0"));
  } catch {
    return BigInt(0);
  }
}

export async function applyCheckoutCoupon(formData: FormData) {
  const code = text(formData.get("couponCode"));
  const email = text(formData.get("email")).toLowerCase();
  const currency = text(formData.get("currency")) || "USD";
  const locale = (text(formData.get("locale")) || "zh") as Locale;
  const subtotalCents = cents(formData.get("subtotalCents"));
  const shippingCents = cents(formData.get("shippingCents"));
  const taxCents = cents(formData.get("taxCents"));
  const session = await auth();

  const result = await validateCouponForCheckout({
    code,
    userId: session?.user?.id,
    email,
    subtotalCents,
    shippingCents,
    taxCents,
    currency
  });

  if (!result.valid) {
    return {
      valid: false,
      code: result.code,
      error: result.error
    };
  }

  return {
    valid: true,
    code: result.code,
    discountCents: result.discountCents.toString(),
    formattedDiscount: formatOrderAmount(
      Number(result.discountCents) / 100,
      currency,
      locale
    )
  };
}
