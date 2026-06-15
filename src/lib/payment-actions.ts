"use server";

import { redirect } from "next/navigation";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import {
  capturePaypalOrder,
  createPaypalOrder,
  createStripeCheckoutSession
} from "@/lib/payment-service";

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

export async function startStripeCheckout(formData: FormData) {
  const orderId = text(formData.get("orderId"));
  const locale = (text(formData.get("locale")) || "zh") as Locale;
  const result = await createStripeCheckoutSession(orderId, locale);

  if (!result.ok || !result.url) {
    redirect(`${localePathFor("/checkout/payment", locale)}?order=${orderId}&error=stripe`);
  }

  redirect(result.url);
}

export async function startPaypalCheckout(formData: FormData) {
  const orderId = text(formData.get("orderId"));
  const locale = (text(formData.get("locale")) || "zh") as Locale;
  const result = await createPaypalOrder(orderId, locale);

  if (!result.ok || !result.url) {
    redirect(`${localePathFor("/checkout/payment", locale)}?order=${orderId}&error=paypal`);
  }

  redirect(result.url);
}

export async function capturePaypalCheckout(paypalOrderId: string, orderId: string, locale: Locale) {
  const result = await capturePaypalOrder(paypalOrderId, orderId);

  if (!result.ok) {
    redirect(`${localePathFor("/checkout/payment", locale)}?order=${orderId}&error=paypal_capture`);
  }

  redirect(`${localePathFor("/checkout/success", locale)}?order=${orderId}`);
}
