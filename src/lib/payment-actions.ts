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
import { lockOrderForUpdate } from "@/lib/payments/order-payment-transition";
import { resolveManualQrSelection } from "@/lib/payments/order-state-write-policy";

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

  const selection = await prisma.$transaction(async (tx) => {
    const lockedOrder = await lockOrderForUpdate(tx, orderId);
    if (!lockedOrder) return { outcome: "order_state_changed" as const };

    const state = resolveManualQrSelection(lockedOrder);
    if (!state.allowed) return { outcome: state.error };

    const reservation = await assertOrderCouponReservationPayable({ orderId, client: tx });
    if (!reservation.ok) return { outcome: reservation.error };

    const totalAmountMinor = decimalAmountToMinor(lockedOrder.totalAmount, lockedOrder.currency);
    if (totalAmountMinor === null) return { outcome: "invalid_order_amount" as const };
    if (totalAmountMinor === BigInt(0)) return { outcome: "free_order" as const };
    if (provider === "wechat_pay" && lockedOrder.currency !== "CNY") {
      return { outcome: "wechat_cny_only" as const };
    }

    await tx.order.update({
      where: { id: orderId },
      data: {
        paymentProvider: provider,
        paymentReference: "manual_qr"
      }
    });
    return { outcome: "selected" as const };
  });

  if (selection.outcome === "order_already_paid") {
    redirect(`${localePathFor("/checkout/payment", locale)}?order=${orderId}&error=order_state_changed`);
  }
  if (selection.outcome === "order_state_changed") {
    redirect(`${localePathFor("/checkout/payment", locale)}?order=${orderId}&error=order_state_changed`);
  }
  if (selection.outcome === "coupon_reservation_expired") {
    redirect(`${localePathFor("/checkout/payment", locale)}?order=${orderId}&error=${selection.outcome}`);
  }
  if (selection.outcome === "free_order") {
    await markOrderPaid({ orderId, provider: "free_order", reference: "coupon_zero_total" });
    redirect(`${localePathFor("/checkout/success", locale)}?order=${orderId}`);
  }
  if (selection.outcome === "wechat_cny_only") {
    redirect(`${localePathFor("/checkout/payment", locale)}?order=${orderId}&error=wechat_cny_only`);
  }
  if (selection.outcome !== "selected") {
    redirect(`${localePathFor("/checkout/payment", locale)}?order=${orderId}&error=manual`);
  }

  revalidatePath(localePathFor(`/checkout/payment`, locale));
  revalidatePath(`/admin/orders/${orderId}`);
  redirect(`${localePathFor("/checkout/payment", locale)}?order=${orderId}&method=${provider}`);
}
