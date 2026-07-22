"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import {
  capturePaypalOrder,
  createPaypalOrder,
  createStripeCheckoutSession,
  markOrderPaid
} from "@/lib/payment-service";
import { prisma } from "@/lib/prisma";
import { assertOrderCouponReservationPayable } from "@/lib/coupons/coupon-lifecycle";
import { decimalAmountToMinor } from "@/lib/payments/payment-amount";

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

export async function startStripeCheckout(formData: FormData) {
  const orderId = text(formData.get("orderId"));
  const locale = (text(formData.get("locale")) || "zh") as Locale;
  const result = await createStripeCheckoutSession(orderId, locale);

  if (result.ok && "free" in result && result.free) {
    redirect(`${localePathFor("/checkout/success", locale)}?order=${orderId}`);
  }

  if (!result.ok || !result.url) {
    const error = result.error === "coupon_reservation_expired" ? result.error : "stripe";
    redirect(`${localePathFor("/checkout/payment", locale)}?order=${orderId}&error=${error}`);
  }

  redirect(result.url);
}

export async function startPaypalCheckout(formData: FormData) {
  const orderId = text(formData.get("orderId"));
  const locale = (text(formData.get("locale")) || "zh") as Locale;
  const result = await createPaypalOrder(orderId, locale);

  if (result.ok && "free" in result && result.free) {
    redirect(`${localePathFor("/checkout/success", locale)}?order=${orderId}`);
  }

  if (!result.ok || !result.url) {
    const error = result.error === "coupon_reservation_expired" ? result.error : "paypal";
    redirect(`${localePathFor("/checkout/payment", locale)}?order=${orderId}&error=${error}`);
  }

  redirect(result.url);
}

export async function capturePaypalCheckout(paypalOrderId: string, orderId: string, locale: Locale) {
  const result = await capturePaypalOrder(paypalOrderId, orderId);

  if (!result.ok) {
    if (result.error === "paypal_captured_local_sync_failed") {
      redirect(`${localePathFor("/checkout/success", locale)}?order=${orderId}&paymentSyncPending=1`);
    }
    const error = result.error === "coupon_reservation_expired" ? result.error : "paypal_capture";
    redirect(`${localePathFor("/checkout/payment", locale)}?order=${orderId}&error=${error}`);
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

  const reservation = await assertOrderCouponReservationPayable({ orderId });
  if (!reservation.ok) {
    redirect(`${localePathFor("/checkout/payment", locale)}?order=${orderId}&error=${reservation.error}`);
  }

  const paymentOrder = await prisma.order.findUnique({
    where: { id: orderId },
    select: { currency: true, totalAmount: true, deletedAt: true, paymentStatus: true }
  });
  if (!paymentOrder || paymentOrder.deletedAt) {
    redirect(`${localePathFor("/checkout/payment", locale)}?order=${orderId}&error=manual`);
  }
  if (paymentOrder.paymentStatus === "paid") {
    redirect(`${localePathFor("/checkout/success", locale)}?order=${orderId}`);
  }
  const totalAmountMinor = decimalAmountToMinor(paymentOrder.totalAmount, paymentOrder.currency);
  if (totalAmountMinor === null) {
    redirect(`${localePathFor("/checkout/payment", locale)}?order=${orderId}&error=manual`);
  }
  if (totalAmountMinor === BigInt(0)) {
    await markOrderPaid({ orderId, provider: "free_order", reference: "coupon_zero_total" });
    redirect(`${localePathFor("/checkout/success", locale)}?order=${orderId}`);
  }

  if (provider === "wechat_pay") {
    if (paymentOrder.currency !== "CNY") {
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
