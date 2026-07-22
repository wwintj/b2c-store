import { createHmac, timingSafeEqual } from "crypto";
import { revalidatePath } from "next/cache";
import { adminUrl, notifyAdmin, notifyCustomer, storefrontUrl } from "@/lib/notifications";
import { paymentStatusLabels } from "@/lib/admin/order-status";
import { deductInventoryForOrder } from "@/lib/inventory";
import { paymentStatusUpdatedEmail } from "@/lib/notifications/email-templates";
import { formatOrderAmount } from "@/lib/order-format";
import { prisma } from "@/lib/prisma";
import { getPublicSiteUrl } from "@/lib/site-url";
import { getPaymentSettings } from "@/lib/settings/payment-settings";
import {
  assertOrderCouponReservationPayable,
  consumeOrderCouponReservation
} from "@/lib/coupons/coupon-lifecycle";

function appUrl() {
  return getPublicSiteUrl();
}

function localizedPath(locale: string, path: string) {
  return `${locale === "zh" ? "" : `/${locale}`}${path}`;
}

function toCents(value: { toString(): string }) {
  const [whole, fraction = ""] = value.toString().split(".");
  return Number.parseInt(whole, 10) * 100 + Number.parseInt(fraction.padEnd(2, "0").slice(0, 2) || "0", 10);
}

function decimalString(value: { toString(): string }) {
  return value.toString();
}

async function notifyPaidOrder(orderId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      orderNumber: true,
      email: true,
      currency: true,
      totalAmount: true
    }
  });

  if (!order) return;

  const customerEmail = paymentStatusUpdatedEmail({
    siteName: "B2C Store",
    orderNumber: order.orderNumber,
    paymentStatus: paymentStatusLabels.paid,
    orderUrl: storefrontUrl(`/account/orders/${order.id}`)
  });

  await notifyCustomer("payment_status_changed", {
    to: order.email,
    ...customerEmail
  });
  await notifyAdmin("payment_status_changed", {
    subject: `支付成功：${order.orderNumber}`,
    text: [
      "💳 支付成功",
      "",
      `訂單號：${order.orderNumber}`,
      `金額：${formatOrderAmount(order.totalAmount, order.currency, "zh")}`,
      "",
      `後台查看：${adminUrl(`/admin/orders/${order.id}`)}`
    ].join("\n")
  });
}

export async function markOrderPaid({
  orderId,
  provider,
  reference
}: {
  orderId: string;
  provider: "stripe" | "paypal";
  reference: string;
}) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, paymentStatus: true }
  });

  if (!order || order.paymentStatus === "paid") {
    return;
  }

  await prisma.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: orderId },
      data: {
        paymentStatus: "paid",
        paymentProvider: provider,
        paymentReference: reference,
        paidAt: new Date()
      }
    });
    await consumeOrderCouponReservation({
      client: tx,
      orderId,
      source: `${provider}_payment`
    });
    await deductInventoryForOrder(tx, orderId);
  });

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/account/orders");
  await notifyPaidOrder(orderId);
}

export async function createStripeCheckoutSession(orderId: string, locale = "zh") {
  const settings = await getPaymentSettings();
  if (!settings.stripe.enabled || !settings.stripe.secretKey) {
    return { ok: false, error: "stripe_disabled" };
  }

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true }
  });

  if (!order || order.deletedAt || order.paymentStatus === "paid") {
    return { ok: false, error: "invalid_order" };
  }

  const reservation = await assertOrderCouponReservationPayable({ orderId });
  if (!reservation.ok) return reservation;

  const params = new URLSearchParams();
  params.set("mode", "payment");
  params.set("success_url", `${appUrl()}${localizedPath(locale, `/checkout/success?order=${order.id}`)}`);
  params.set("cancel_url", `${appUrl()}${localizedPath(locale, `/checkout/cancel?order=${order.id}`)}`);
  params.set("metadata[orderId]", order.id);
  params.set("metadata[orderNumber]", order.orderNumber);
  order.items.forEach((item, index) => {
    params.set(`line_items[${index}][quantity]`, String(item.quantity));
    params.set(`line_items[${index}][price_data][currency]`, order.currency.toLowerCase());
    params.set(`line_items[${index}][price_data][unit_amount]`, String(toCents(item.unitPrice)));
    params.set(`line_items[${index}][price_data][product_data][name]`, item.productName);
  });

  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      authorization: `Bearer ${settings.stripe.secretKey}`,
      "content-type": "application/x-www-form-urlencoded"
    },
    body: params
  });
  const payload = (await response.json().catch(() => null)) as
    | { id?: string; url?: string; error?: { message?: string } }
    | null;

  if (!response.ok || !payload?.url) {
    return { ok: false, error: payload?.error?.message || "stripe_failed" };
  }

  return { ok: true, url: payload.url };
}

export function verifyStripeSignature(rawBody: string, signature: string, secret: string) {
  const timestamp = signature.split(",").find((part) => part.startsWith("t="))?.slice(2);
  const expected = signature.split(",").find((part) => part.startsWith("v1="))?.slice(3);
  if (!timestamp || !expected) return false;

  const digest = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
  const left = Buffer.from(digest);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

async function paypalAccessToken() {
  const settings = await getPaymentSettings();
  if (!settings.paypal.enabled || !settings.paypal.clientId || !settings.paypal.clientSecret) {
    return { ok: false as const, error: "paypal_disabled" };
  }

  const baseUrl = settings.paypal.mode === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
  const response = await fetch(`${baseUrl}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      authorization: `Basic ${Buffer.from(`${settings.paypal.clientId}:${settings.paypal.clientSecret}`).toString("base64")}`,
      "content-type": "application/x-www-form-urlencoded"
    },
    body: "grant_type=client_credentials"
  });
  const payload = (await response.json().catch(() => null)) as { access_token?: string; error_description?: string } | null;
  if (!response.ok || !payload?.access_token) {
    return { ok: false as const, error: payload?.error_description || "paypal_token_failed" };
  }

  return { ok: true as const, token: payload.access_token, baseUrl };
}

export async function createPaypalOrder(orderId: string, locale = "zh") {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order || order.deletedAt || order.paymentStatus === "paid") {
    return { ok: false, error: "invalid_order" };
  }

  const reservation = await assertOrderCouponReservationPayable({ orderId });
  if (!reservation.ok) return reservation;

  const auth = await paypalAccessToken();
  if (!auth.ok) return auth;

  const response = await fetch(`${auth.baseUrl}/v2/checkout/orders`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${auth.token}`,
      "content-type": "application/json"
    },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [
        {
          custom_id: order.id,
          invoice_id: order.orderNumber,
          amount: {
            currency_code: order.currency,
            value: decimalString(order.totalAmount)
          }
        }
      ],
      application_context: {
        return_url: `${appUrl()}${localizedPath(locale, `/checkout/paypal/return?order=${order.id}`)}`,
        cancel_url: `${appUrl()}${localizedPath(locale, `/checkout/cancel?order=${order.id}`)}`
      }
    })
  });
  const payload = (await response.json().catch(() => null)) as
    | { id?: string; links?: Array<{ rel: string; href: string }>; message?: string }
    | null;
  const approveUrl = payload?.links?.find((link) => link.rel === "approve")?.href;

  if (!response.ok || !payload?.id || !approveUrl) {
    return { ok: false, error: payload?.message || "paypal_failed" };
  }

  return { ok: true, id: payload.id, url: approveUrl };
}

export async function capturePaypalOrder(paypalOrderId: string, expectedOrderId: string) {
  const reservation = await assertOrderCouponReservationPayable({ orderId: expectedOrderId });
  if (!reservation.ok) return reservation;

  const auth = await paypalAccessToken();
  if (!auth.ok) return auth;

  const response = await fetch(`${auth.baseUrl}/v2/checkout/orders/${paypalOrderId}/capture`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${auth.token}`,
      "content-type": "application/json"
    }
  });
  const payload = (await response.json().catch(() => null)) as
    | { id?: string; status?: string; purchase_units?: Array<{ custom_id?: string; payments?: { captures?: Array<{ id?: string }> } }>; message?: string }
    | null;
  const customId = payload?.purchase_units?.[0]?.custom_id;
  const captureId = payload?.purchase_units?.[0]?.payments?.captures?.[0]?.id || payload?.id || paypalOrderId;

  if (!response.ok || customId !== expectedOrderId) {
    return { ok: false, error: payload?.message || "paypal_capture_failed" };
  }

  await markOrderPaid({ orderId: expectedOrderId, provider: "paypal", reference: captureId });
  return { ok: true };
}
