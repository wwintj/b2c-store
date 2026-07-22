import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  decimalAmountToMinor,
  gatewayPaymentMatchesOrder
} from "../src/lib/payments/payment-amount";

assert.equal(decimalAmountToMinor("123.45", "USD"), BigInt(12345));
assert.equal(decimalAmountToMinor("123.450", "USD"), BigInt(12345));
assert.equal(decimalAmountToMinor("123.451", "USD"), null, "discarded non-zero precision must fail");
assert.equal(decimalAmountToMinor("1299", "JPY"), BigInt(1299));
assert.equal(decimalAmountToMinor("1299.00", "JPY"), BigInt(1299));
assert.equal(decimalAmountToMinor("1299.10", "JPY"), null);
assert.equal(decimalAmountToMinor("-1", "USD"), null);
assert.equal(decimalAmountToMinor("1.00", "XYZ"), null);

assert.equal(gatewayPaymentMatchesOrder({
  orderAmount: "88.80",
  orderCurrency: "USD",
  gatewayAmountMinor: 8880,
  gatewayCurrency: "usd"
}).valid, true);
assert.deepEqual(gatewayPaymentMatchesOrder({
  orderAmount: "88.80",
  orderCurrency: "USD",
  gatewayAmountMinor: 8879,
  gatewayCurrency: "USD"
}), { valid: false, reason: "amount_mismatch" });
assert.deepEqual(gatewayPaymentMatchesOrder({
  orderAmount: "88.80",
  orderCurrency: "USD",
  gatewayAmountMinor: 8880,
  gatewayCurrency: "EUR"
}), { valid: false, reason: "currency_mismatch" });

const paymentService = readFileSync("src/lib/payment-service.ts", "utf8");
const paymentActions = readFileSync("src/lib/payment-actions.ts", "utf8");
const stripeWebhook = readFileSync("src/app/api/payments/stripe/webhook/route.ts", "utf8");

const stripeStart = paymentService.indexOf("export async function createStripeCheckoutSession");
const paypalStart = paymentService.indexOf("export async function createPaypalOrder");
const stripeSource = paymentService.slice(stripeStart, paypalStart);
assert.match(stripeSource, /decimalAmountToMinor\(order\.totalAmount, order\.currency\)/);
assert.match(stripeSource, /line_items\[0\]\[quantity\]/);
assert.match(stripeSource, /line_items\[0\]\[price_data\]\[unit_amount\].*totalAmountMinor\.toString\(\)/);
assert.doesNotMatch(stripeSource, /unitPrice|order\.items/);
for (const metadata of ["orderId", "orderNumber", "subtotalAmount", "shippingAmount", "taxAmount", "discountAmount", "couponCode"]) {
  assert.match(stripeSource, new RegExp(`metadata\\[${metadata}\\]`));
}
assert.ok(stripeSource.indexOf("totalAmountMinor === BigInt(0)") < stripeSource.indexOf("getPaymentSettings()"));
assert.match(stripeSource, /provider: "free_order", reference: "coupon_zero_total"/);

assert.match(stripeWebhook, /session\.payment_status !== "paid" \|\| session\.status !== "complete"/);
assert.match(stripeWebhook, /gatewayPaymentMatchesOrder/);
assert.match(stripeWebhook, /session\.metadata\?\.orderNumber === order\.orderNumber/);
assert.ok(stripeWebhook.indexOf("gatewayPaymentMatchesOrder") < stripeWebhook.indexOf("await markOrderPaid"));

const captureStart = paymentService.indexOf("export async function capturePaypalOrder");
const captureSource = paymentService.slice(captureStart);
for (const fragment of [
  'payload?.status !== "COMPLETED"',
  'capture?.status !== "COMPLETED"',
  "customId !== expectedOrderId",
  "gatewayPaymentMatchesOrder"
]) assert.ok(captureSource.includes(fragment), `PayPal capture must validate ${fragment}`);
assert.ok(captureSource.indexOf("gatewayPaymentMatchesOrder") < captureSource.indexOf("await markOrderPaid"));
assert.match(paymentActions, /selectManualQrPayment[\s\S]*totalAmountMinor === BigInt\(0\)[\s\S]*provider: "free_order"/);

console.log("Coupon payment amount and gateway validation checks passed.");
