import { createHmac, timingSafeEqual } from "crypto";
import { revalidatePath } from "next/cache";
import { adminUrl, notifyAdmin, notifyCustomer, storefrontUrl } from "@/lib/notifications";
import { paymentStatusLabels } from "@/lib/admin/order-status";
import { paymentStatusUpdatedEmail } from "@/lib/notifications/email-templates";
import { formatOrderAmount } from "@/lib/order-format";
import { prisma } from "@/lib/prisma";
import { getPublicSiteUrl } from "@/lib/site-url";
import { getPaymentSettings } from "@/lib/settings/payment-settings";
import { getSiteSettings } from "@/lib/settings/site-settings";
import {
  assertOrderCouponReservationPayable,
} from "@/lib/coupons/coupon-lifecycle";
import { decimalAmountToMinor, gatewayPaymentMatchesOrder } from "@/lib/payments/payment-amount";
import { transitionOrderToPaidInTransaction } from "@/lib/payments/order-payment-transition";

function appUrl() {
  return getPublicSiteUrl();
}

function localizedPath(locale: string, path: string) {
  return `${locale === "zh" ? "" : `/${locale}`}${path}`;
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
    siteName: (await getSiteSettings()).frontendSiteName,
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
      `订单号：${order.orderNumber}`,
      `金额：${formatOrderAmount(order.totalAmount, order.currency, "zh")}`,
      "",
      `后台查看：${adminUrl(`/admin/orders/${order.id}`)}`
    ].join("\n")
  });
}

export async function notifyRestoredOrderPayment({
  orderId,
  provider,
  reference,
  previousDeletedAt,
  previousStatus,
  couponLatePayment
}: {
  orderId: string;
  provider: string | null;
  reference: string | null;
  previousDeletedAt: Date;
  previousStatus: string;
  couponLatePayment: boolean;
}) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, orderNumber: true, currency: true, totalAmount: true }
  });
  if (!order) return;

  await notifyAdmin("payment_status_changed", {
    subject: `⚠️ 回收站订单收到真实付款：${order.orderNumber}`,
    text: [
      "⚠️ 回收站订单收到真实付款",
      "",
      `订单号：${order.orderNumber}`,
      `支付渠道：${provider || "未知"}`,
      `支付流水：${reference || "-"}`,
      `支付金额：${formatOrderAmount(order.totalAmount, order.currency, "zh")}`,
      `原删除时间：${previousDeletedAt.toISOString()}`,
      `原订单状态：${previousStatus}`,
      `优惠码迟到付款：${couponLatePayment ? "已将释放记录转为核销" : "无"}`,
      "处理提示：请确认库存和后续履约，已取消订单仍保持取消状态。",
      "",
      `后台查看：${adminUrl(`/admin/orders/${order.id}`)}`
    ].join("\n")
  });
}

export async function markOrderPaid({
  orderId,
  provider,
  reference,
  restoreDeletedOrder = false
}: {
  orderId: string;
  provider: "stripe" | "paypal" | "free_order";
  reference: string;
  restoreDeletedOrder?: boolean;
}) {
  const result = await prisma.$transaction((tx) => transitionOrderToPaidInTransaction({
    client: tx,
    orderId,
    source: `${provider}_payment`,
    provider,
    reference,
    restoreDeletedOrder: provider === "free_order" ? false : restoreDeletedOrder
  }));
  if (!result.changed) return result;

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/account/orders");
  await notifyPaidOrder(orderId);
  if (result.restoredFromTrash && result.previousDeletedAt && result.previousOrder) {
    await notifyRestoredOrderPayment({
      orderId,
      provider: result.order.paymentProvider,
      reference: result.order.paymentReference,
      previousDeletedAt: result.previousDeletedAt,
      previousStatus: result.previousOrder.status,
      couponLatePayment: result.couponLatePayment
    });
  }
  return result;
}

export async function createStripeCheckoutSession(orderId: string, locale = "zh") {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      orderNumber: true,
      currency: true,
      totalAmount: true,
      subtotalAmount: true,
      shippingAmount: true,
      taxAmount: true,
      discountAmount: true,
      couponCode: true,
      deletedAt: true,
      paymentStatus: true
    }
  });

  if (!order || order.deletedAt || order.paymentStatus === "paid") {
    return { ok: false, error: "invalid_order" };
  }

  const reservation = await assertOrderCouponReservationPayable({ orderId });
  if (!reservation.ok) return reservation;
  const totalAmountMinor = decimalAmountToMinor(order.totalAmount, order.currency);
  if (totalAmountMinor === null) return { ok: false, error: "invalid_order_amount" };
  if (totalAmountMinor === BigInt(0)) {
    await markOrderPaid({ orderId, provider: "free_order", reference: "coupon_zero_total" });
    return { ok: true as const, free: true as const };
  }

  const settings = await getPaymentSettings();
  if (!settings.stripe.enabled || !settings.stripe.secretKey) {
    return { ok: false, error: "stripe_disabled" };
  }

  const params = new URLSearchParams();
  params.set("mode", "payment");
  params.set("success_url", `${appUrl()}${localizedPath(locale, `/checkout/success?order=${order.id}`)}`);
  params.set("cancel_url", `${appUrl()}${localizedPath(locale, `/checkout/cancel?order=${order.id}`)}`);
  params.set("metadata[orderId]", order.id);
  params.set("metadata[orderNumber]", order.orderNumber);
  params.set("metadata[subtotalAmount]", decimalString(order.subtotalAmount));
  params.set("metadata[shippingAmount]", decimalString(order.shippingAmount));
  params.set("metadata[taxAmount]", decimalString(order.taxAmount));
  params.set("metadata[discountAmount]", decimalString(order.discountAmount));
  if (order.couponCode) params.set("metadata[couponCode]", order.couponCode);
  params.set("line_items[0][quantity]", "1");
  params.set("line_items[0][price_data][currency]", order.currency.toLowerCase());
  params.set("line_items[0][price_data][unit_amount]", totalAmountMinor.toString());
  params.set("line_items[0][price_data][product_data][name]", `Order ${order.orderNumber}`);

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

const STRIPE_SIGNATURE_TOLERANCE_SECONDS = 300;

export function verifyStripeSignature(
  rawBody: string,
  signature: string,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000)
) {
  const parts = signature.split(",").map((part) => part.trim());
  const timestamp = parts.find((part) => part.startsWith("t="))?.slice(2);
  // Stripe sends one v1 entry per active secret while a secret is being rolled.
  const candidates = parts.filter((part) => part.startsWith("v1=")).map((part) => part.slice(3));
  if (!timestamp || !/^\d+$/.test(timestamp) || !candidates.length) return false;

  // Reject replays of an old, validly signed event.
  if (Math.abs(nowSeconds - Number(timestamp)) > STRIPE_SIGNATURE_TOLERANCE_SECONDS) return false;

  const digest = Buffer.from(createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex"));
  return candidates.some((expected) => {
    const candidate = Buffer.from(expected);
    return candidate.length === digest.length && timingSafeEqual(digest, candidate);
  });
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
  const totalAmountMinor = decimalAmountToMinor(order.totalAmount, order.currency);
  if (totalAmountMinor === null) return { ok: false, error: "invalid_order_amount" };
  if (totalAmountMinor === BigInt(0)) {
    await markOrderPaid({ orderId, provider: "free_order", reference: "coupon_zero_total" });
    return { ok: true as const, free: true as const };
  }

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
  const order = await prisma.order.findUnique({
    where: { id: expectedOrderId },
    select: { id: true, currency: true, totalAmount: true, deletedAt: true, paymentStatus: true }
  });
  if (!order || order.deletedAt) return { ok: false, error: "invalid_order" };
  if (order.paymentStatus === "paid") return { ok: true as const, alreadyPaid: true as const };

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
    | {
        id?: string;
        status?: string;
        purchase_units?: Array<{
          custom_id?: string;
          payments?: { captures?: Array<{
            id?: string;
            status?: string;
            amount?: { currency_code?: string; value?: string };
          }> };
        }>;
        message?: string;
      }
    | null;
  const customId = payload?.purchase_units?.[0]?.custom_id;
  const capture = payload?.purchase_units?.[0]?.payments?.captures?.[0];
  const captureId = capture?.id || payload?.id || paypalOrderId;

  if (!response.ok || payload?.status !== "COMPLETED" || capture?.status !== "COMPLETED" || customId !== expectedOrderId) {
    return { ok: false, error: payload?.message || "paypal_capture_failed" };
  }
  const capturedAmountMinor = capture.amount?.value && capture.amount.currency_code
    ? decimalAmountToMinor(capture.amount.value, capture.amount.currency_code)
    : null;
  const paymentMatch = gatewayPaymentMatchesOrder({
    orderAmount: order.totalAmount,
    orderCurrency: order.currency,
    gatewayAmountMinor: capturedAmountMinor,
    gatewayCurrency: capture.amount?.currency_code
  });
  if (!paymentMatch.valid) {
    console.error("PayPal capture did not match the local order", {
      orderId: expectedOrderId,
      paypalOrderId,
      reason: paymentMatch.reason
    });
    return { ok: false, error: "paypal_payment_mismatch" };
  }

  try {
    const localResult = await markOrderPaid({
      orderId: expectedOrderId,
      provider: "paypal",
      reference: captureId,
      restoreDeletedOrder: true
    });
    if (!localResult.order || localResult.order.paymentStatus !== "paid") {
      throw new Error("paypal_capture_not_recorded");
    }
    return { ok: true };
  } catch (error) {
    const candidate = error && typeof error === "object"
      ? error as { name?: unknown; code?: unknown }
      : null;
    console.error("PayPal capture succeeded but local payment synchronization failed", {
      orderId: expectedOrderId,
      paypalOrderId,
      captureId,
      name: typeof candidate?.name === "string" ? candidate.name : "UnknownError",
      code: typeof candidate?.code === "string" ? candidate.code : "local_sync_failed"
    });
    await notifyAdmin("payment_status_changed", {
      subject: `⚠️ PayPal 已扣款但本地订单同步失败：${expectedOrderId}`,
      text: [
        "PayPal Capture 已成功，但本地订单未能确认已支付。",
        `订单 ID：${expectedOrderId}`,
        `PayPal Order ID：${paypalOrderId}`,
        `Capture ID：${captureId}`,
        "请人工核对，勿要求客户重复付款。",
        `后台查看：${adminUrl(`/admin/orders/${expectedOrderId}`)}`
      ].join("\n")
    }).catch(() => undefined);
    return { ok: false as const, error: "paypal_captured_local_sync_failed" as const, captured: true as const };
  }
}
