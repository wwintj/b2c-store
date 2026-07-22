import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildCouponCustomerIdentity } from "../src/lib/coupons/coupon-identity";
import {
  couponCodePattern,
  couponRedemptionStatuses,
  couponReleaseReasons,
  getCouponAdminStatus
} from "../src/lib/coupons/coupon-service";

assert.deepEqual(couponRedemptionStatuses, ["reserved", "consumed", "released"]);
assert.deepEqual(couponReleaseReasons, ["cancelled", "deleted", "expired", "admin", "payment_rejected"]);
assert.equal(couponCodePattern.test("WELCOME_10"), true);
assert.equal(couponCodePattern.test("bad code"), false);

const userIdentity = buildCouponCustomerIdentity({ userId: " user-123 ", email: "ignored@example.com" });
const emailIdentity = buildCouponCustomerIdentity({ email: "  Buyer@Example.COM " });
assert.equal(userIdentity?.identityType, "user");
assert.equal(emailIdentity?.identityType, "email");
assert.equal(userIdentity?.identityHash.length, 64);
assert.equal(emailIdentity?.identityHash.length, 64);
assert.deepEqual(emailIdentity, buildCouponCustomerIdentity({ email: "buyer@example.com" }));
assert.notEqual(userIdentity?.identityHash, emailIdentity?.identityHash);
assert.equal(buildCouponCustomerIdentity({}), null);

const now = new Date("2026-07-23T12:00:00.000Z");
const base = { isActive: true, usageLimit: 10, usageCount: 2, reservedCount: 1, startsAt: null, endsAt: null };
assert.equal(getCouponAdminStatus({ ...base, isActive: false }, now), "disabled");
assert.equal(getCouponAdminStatus({ ...base, usageCount: 9 }, now), "exhausted");
assert.equal(getCouponAdminStatus({ ...base, startsAt: new Date("2026-07-24T00:00:00.000Z") }, now), "scheduled");
assert.equal(getCouponAdminStatus({ ...base, endsAt: new Date("2026-07-22T00:00:00.000Z") }, now), "expired");
assert.equal(getCouponAdminStatus(base, now), "active");
assert.equal(getCouponAdminStatus({ ...base, isActive: false, usageCount: 10 }, now), "disabled", "disabled has priority");
assert.equal(getCouponAdminStatus({ ...base, usageCount: 10, startsAt: new Date("2026-07-24T00:00:00.000Z") }, now), "exhausted", "capacity has priority over dates");

const lifecycle = readFileSync("src/lib/coupons/coupon-lifecycle.ts", "utf8");
const orderActions = readFileSync("src/lib/order-actions.ts", "utf8");
const paymentService = readFileSync("src/lib/payment-service.ts", "utf8");
const paymentActions = readFileSync("src/lib/payment-actions.ts", "utf8");
const adminOrderActions = readFileSync("src/lib/admin/order-actions.ts", "utf8");
const paymentTransition = readFileSync("src/lib/payments/order-payment-transition.ts", "utf8");

for (const locale of ["zh", "en", "es", "fr", "ru", "ar"]) {
  const messages = JSON.parse(readFileSync(`messages/${locale}.json`, "utf8")) as {
    checkout?: Record<string, string>;
    orders?: Record<string, string>;
  };
  assert.ok(messages.checkout?.couponReservationExpired, `${locale} checkout message is required`);
  assert.ok(messages.orders?.couponReservationExpired, `${locale} order message is required`);
}

assert.match(lifecycle, /DEFAULT_COUPON_RESERVATION_TTL_HOURS = 24/);
assert.ok(lifecycle.indexOf("lockCoupon(client") < lifecycle.indexOf("ensureAndLockCustomerUsage(client"));
assert.match(lifecycle, /redemption\.status === "consumed"/);
assert.match(lifecycle, /redemption\.status !== "reserved"/);
assert.match(lifecycle, /consume_released_coupon_reservation/);
assert.match(lifecycle, /Math\.max\(0, coupon\.reservedCount - 1\)/);
assert.match(lifecycle, /reservationExpiresAt: \{ lte: now \}/);
assert.match(lifecycle, /coupon_reservation_expired/);

const reserveIndex = orderActions.indexOf("reserveCouponForCheckout({");
const createOrderIndex = orderActions.indexOf("tx.order.create({");
const redemptionIndex = orderActions.indexOf("createReservedCouponRedemption({");
assert.ok(reserveIndex >= 0 && reserveIndex < createOrderIndex && createOrderIndex < redemptionIndex);
assert.doesNotMatch(orderActions.slice(reserveIndex, redemptionIndex), /usageCount:\s*\{\s*increment/);
assert.match(orderActions, /assertOrderCouponReservationPayable\(\{ orderId: currentOrder\.id \}\)/);

assert.match(paymentService, /transitionOrderToPaidInTransaction/);
assert.match(paymentTransition, /consumeOrderCouponReservation\(\{[\s\S]*client,[\s\S]*orderId,[\s\S]*source,[\s\S]*latePaymentContext/);
assert.ok((paymentService.match(/assertOrderCouponReservationPayable/g) ?? []).length >= 3);
assert.match(paymentActions, /selectManualQrPayment[\s\S]*assertOrderCouponReservationPayable/);
assert.match(adminOrderActions, /updateAdminOrderStatus[\s\S]*transitionOrderToPaidInTransaction/);
assert.match(adminOrderActions, /updateAdminOrderStatus[\s\S]*releaseOrderCouponReservation/);
assert.match(adminOrderActions, /deleteAdminOrder[\s\S]*reason: "deleted"/);
assert.match(adminOrderActions, /reviewManualPaymentProof[\s\S]*transitionOrderToPaidInTransaction/);
assert.match(adminOrderActions, /markOrderPaidManually[\s\S]*transitionOrderToPaidInTransaction/);

console.log("Coupon lifecycle pure-function and source-contract checks passed.");
console.log("MySQL row-lock concurrency and rollback behavior still require a deployment test database.");
