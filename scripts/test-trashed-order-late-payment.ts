import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolvePaidOrderRestoration } from "../src/lib/payments/order-payment-restoration";

const deletedAt = new Date("2026-07-23T10:00:00.000Z");

assert.deepEqual(resolvePaidOrderRestoration({
  deletedAt,
  status: "pending",
  restoreDeletedOrder: true
}), {
  restoredFromTrash: true,
  previousDeletedAt: deletedAt,
  nextStatus: "confirmed"
});
assert.deepEqual(resolvePaidOrderRestoration({
  deletedAt,
  status: "cancelled",
  restoreDeletedOrder: true
}), {
  restoredFromTrash: true,
  previousDeletedAt: deletedAt,
  nextStatus: "cancelled"
});
assert.deepEqual(resolvePaidOrderRestoration({
  deletedAt,
  status: "completed",
  restoreDeletedOrder: true
}), {
  restoredFromTrash: true,
  previousDeletedAt: deletedAt,
  nextStatus: "completed"
});
assert.deepEqual(resolvePaidOrderRestoration({
  deletedAt,
  status: "pending",
  restoreDeletedOrder: false
}), {
  restoredFromTrash: false,
  previousDeletedAt: deletedAt,
  nextStatus: "pending"
});

const transition = readFileSync("src/lib/payments/order-payment-transition.ts", "utf8");
const paymentService = readFileSync("src/lib/payment-service.ts", "utf8");
const stripeWebhook = readFileSync("src/app/api/payments/stripe/webhook/route.ts", "utf8");
const paymentActions = readFileSync("src/lib/payment-actions.ts", "utf8");
const adminActions = readFileSync("src/lib/admin/order-actions.ts", "utf8");
const lifecycle = readFileSync("src/lib/coupons/coupon-lifecycle.ts", "utf8");
const successPage = readFileSync("src/app/[locale]/checkout/success/page.tsx", "utf8");
const deleteSource = adminActions.slice(
  adminActions.indexOf("export async function deleteAdminOrder"),
  adminActions.indexOf("export async function restoreAdminOrder")
);

assert.match(transition, /restoreDeletedOrder = false/);
assert.match(transition, /order\.deletedAt && !restoreDeletedOrder/);
assert.match(transition, /const baseResult = \{\s*restoredFromTrash: false,/);
assert.match(transition, /\? \{ deletedAt: null, status: restoration\.nextStatus \}/);
assert.ok(transition.indexOf("lockOrderForUpdate(client, orderId)") < transition.indexOf("deletedAt: null"));
assert.ok(transition.indexOf("deletedAt: null") < transition.indexOf("consumeOrderCouponReservation({"));
assert.ok(transition.indexOf("consumeOrderCouponReservation({") < transition.indexOf("deductInventoryForOrder(client, orderId)"));
assert.match(transition, /restore_trashed_order_after_payment/);
assert.match(transition, /late_payment_received/);
assert.match(transition, /couponTransition\.latePayment/);
assert.ok(deleteSource.indexOf("lockOrderForUpdate(tx, id)") < deleteSource.indexOf("canMoveOrderToTrash(lockedOrder)"));
assert.match(deleteSource, /payment_completed_during_action/);

const markSource = paymentService.slice(
  paymentService.indexOf("export async function markOrderPaid"),
  paymentService.indexOf("export async function createStripeCheckoutSession")
);
assert.match(markSource, /restoreDeletedOrder = false/);
assert.match(markSource, /provider === "free_order" \? false : restoreDeletedOrder/);
assert.match(markSource, /if \(!result\.changed\) return result/);
assert.match(markSource, /notifyRestoredOrderPayment/);

assert.doesNotMatch(stripeWebhook, /order && !order\.deletedAt/);
assert.match(stripeWebhook, /restoreDeletedOrder: true/);
assert.match(stripeWebhook, /localResult\.order\.paymentStatus !== "paid"/);

const paypalCapture = paymentService.slice(paymentService.indexOf("export async function capturePaypalOrder"));
assert.ok(paypalCapture.indexOf("if (!order || order.deletedAt)") < paypalCapture.indexOf("paypalAccessToken()"));
assert.ok(paypalCapture.indexOf('capture?.status !== "COMPLETED"') < paypalCapture.indexOf("restoreDeletedOrder: true"));
assert.match(paypalCapture, /paypal_captured_local_sync_failed/);
assert.match(paypalCapture, /勿要求客户重复付款/);

assert.match(paymentActions, /paypal_captured_local_sync_failed[\s\S]*paymentSyncPending=1/);
assert.match(successPage, /paymentCapturedSyncPending/);
assert.match(successPage, /order\.paymentStatus === "paid" \|\| paymentSyncPending/);

const reviewSource = adminActions.slice(
  adminActions.indexOf("export async function reviewManualPaymentProof"),
  adminActions.indexOf("export async function markOrderPaidManually")
);
const manualSource = adminActions.slice(adminActions.indexOf("export async function markOrderPaidManually"));
assert.match(reviewSource, /restoreDeletedOrder: true/);
assert.match(manualSource, /restoreDeletedOrder: true/);
assert.match(reviewSource, /notifyRestoredOrderPayment/);
assert.match(manualSource, /notifyRestoredOrderPayment/);

for (const fragment of [
  "consume_released_coupon_reservation",
  "orderWasDeleted",
  "previousDeletedAt",
  "paymentSource",
  "exceededUsageLimit",
  "exceededPerUserLimit"
]) assert.ok(lifecycle.includes(fragment), `coupon late-payment audit must include ${fragment}`);

for (const locale of ["zh", "en", "es", "fr", "ru", "ar"]) {
  const messages = JSON.parse(readFileSync(`messages/${locale}.json`, "utf8")) as {
    checkout?: Record<string, string>;
  };
  assert.ok(messages.checkout?.paymentConfirmationPending);
  assert.ok(messages.checkout?.paymentCapturedSyncPending);
}

console.log("Trashed-order trusted late-payment source and restoration checks passed.");
console.log("True concurrent delete/payment behavior still requires a MySQL deployment test database.");
