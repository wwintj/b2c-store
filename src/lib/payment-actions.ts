"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import {
  capturePaypalOrder,
  createPaypalOrder,
  createStripeCheckoutSession
} from "@/lib/payment-service";
import { prisma } from "@/lib/prisma";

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

export async function selectManualQrPayment(formData: FormData) {
  const orderId = text(formData.get("orderId"));
  const locale = (text(formData.get("locale")) || "zh") as Locale;
  const provider = text(formData.get("provider"));

  if (!orderId || (provider !== "alipay" && provider !== "wechat_pay")) {
    redirect(`${localePathFor("/checkout/payment", locale)}?order=${orderId}&error=manual`);
  }

  if (provider === "wechat_pay") {
    const order = await prisma.order.findUnique({ where: { id: orderId }, select: { currency: true } });
    if (!order || order.currency !== "CNY") {
      redirect(`${localePathFor("/checkout/payment", locale)}?order=${orderId}&error=wechat_cny_only`);
    }
  }

  await prisma.order.update({
    where: { id: orderId },
    data: {
      paymentProvider: provider,
      paymentReference: "manual_qr"
    }
  });

  revalidatePath(localePathFor(`/checkout/payment`, locale));
  revalidatePath(`/admin/orders/${orderId}`);
  redirect(`${localePathFor("/checkout/payment", locale)}?order=${orderId}&method=${provider}`);
}
