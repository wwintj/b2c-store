import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const transition = readFileSync("src/lib/payments/order-payment-transition.ts", "utf8");
const paymentService = readFileSync("src/lib/payment-service.ts", "utf8");
const adminActions = readFileSync("src/lib/admin/order-actions.ts", "utf8");
const orderActions = readFileSync("src/lib/order-actions.ts", "utf8");
const stateWritePolicy = readFileSync("src/lib/payments/order-state-write-policy.ts", "utf8");

const transitionBody = transition.slice(transition.indexOf("export async function transitionOrderToPaidInTransaction"));
const lockIndex = transitionBody.indexOf("lockOrderForUpdate(client, orderId)");
const paidCheckIndex = transitionBody.indexOf('order.paymentStatus === "paid"');
const paidUpdateIndex = transitionBody.indexOf('paymentStatus: "paid"');
const consumeIndex = transitionBody.indexOf("consumeOrderCouponReservation");
const inventoryIndex = transitionBody.indexOf("deductInventoryForOrder");
assert.ok(lockIndex >= 0 && lockIndex < paidCheckIndex);
assert.ok(paidCheckIndex < paidUpdateIndex && paidUpdateIndex < consumeIndex && consumeIndex < inventoryIndex);
assert.match(transitionBody, /order\.paymentStatus === "paid"\) \{\s*return \{ changed: false as const, order, \.\.\.baseResult \}/);
assert.match(transitionBody, /changed: true as const,[\s\S]*order: updatedOrder,[\s\S]*previousOrder: order/);
assert.match(transitionBody, /Order -> Coupon -> CustomerUsage -> Redemption -> Inventory/);

const markStart = paymentService.indexOf("export async function markOrderPaid");
const stripeStart = paymentService.indexOf("export async function createStripeCheckoutSession");
const markSource = paymentService.slice(markStart, stripeStart);
assert.match(markSource, /if \(!result\.changed\) return result/);
assert.ok(markSource.indexOf("if (!result.changed)") < markSource.indexOf("notifyPaidOrder"));

assert.ok((adminActions.match(/transitionOrderToPaidInTransaction\(/g) ?? []).length >= 3);
assert.doesNotMatch(adminActions, /consumeOrderCouponReservation|deductInventoryForOrder/);
assert.match(adminActions, /if \(!reviewResult\.changed\)/);
assert.match(adminActions, /if \(!paidResult\.changed\)/);
assert.match(adminActions, /lockOrderForUpdate\(tx, id\)/);
const reviewSource = adminActions.slice(
  adminActions.indexOf("export async function reviewManualPaymentProof"),
  adminActions.indexOf("export async function markOrderPaidManually")
);
assert.ok(reviewSource.indexOf("lockOrderForUpdate(tx, id)") < reviewSource.indexOf("transitionOrderToPaidInTransaction({"));
assert.ok(reviewSource.indexOf('paymentReviewStatus !== "submitted"') < reviewSource.indexOf("transitionOrderToPaidInTransaction({"));
assert.match(reviewSource, /if \(!isApproved \|\| reviewResult\.paymentStatusChanged\)/);

const paypalCapture = paymentService.slice(paymentService.indexOf("export async function capturePaypalOrder"));
assert.ok(paypalCapture.indexOf('order.paymentStatus === "paid"') < paypalCapture.indexOf("paypalAccessToken()"));

const reserveIndex = orderActions.indexOf("reserveCouponForCheckout({");
const createOrderIndex = orderActions.indexOf("tx.order.create({");
const redemptionIndex = orderActions.indexOf("createReservedCouponRedemption({");
assert.ok(reserveIndex >= 0 && reserveIndex < createOrderIndex && createOrderIndex < redemptionIndex);
assert.match(orderActions, /Coupon -> CustomerUsage -> create Order -> Redemption/);
assert.match(stateWritePolicy, /currentPaymentStatus === "paid" && requestedPaymentStatus !== "paid"/);
assert.match(adminActions, /updatedOrder\.paymentStatus !== "paid"/);

console.log("Payment transition idempotency and lock-order source contracts passed.");
console.log("True concurrent callback behavior still requires a MySQL deployment test database.");
