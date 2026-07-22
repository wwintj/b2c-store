import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  resolveManualQrSelection,
  resolvePaymentProofSubmission,
  resolvePaymentStatusWrite
} from "../src/lib/payments/order-state-write-policy";

assert.deepEqual(resolvePaymentStatusWrite({
  currentPaymentStatus: "paid",
  requestedPaymentStatus: "unpaid"
}), { allowed: false, error: "paid_status_irreversible" });
assert.deepEqual(resolvePaymentStatusWrite({
  currentPaymentStatus: "paid",
  requestedPaymentStatus: "refunded"
}), { allowed: false, error: "paid_status_irreversible" });
assert.deepEqual(resolvePaymentStatusWrite({
  currentPaymentStatus: "paid",
  requestedPaymentStatus: "paid"
}), { allowed: true });
assert.deepEqual(resolvePaymentStatusWrite({
  currentPaymentStatus: "unpaid",
  requestedPaymentStatus: "failed"
}), { allowed: true });

assert.deepEqual(resolveManualQrSelection({ deletedAt: new Date(), paymentStatus: "unpaid" }), {
  allowed: false,
  error: "order_state_changed"
});
assert.deepEqual(resolveManualQrSelection({ deletedAt: null, paymentStatus: "paid" }), {
  allowed: false,
  error: "order_already_paid"
});
assert.deepEqual(resolveManualQrSelection({ deletedAt: null, paymentStatus: "unpaid" }), {
  allowed: true
});

assert.deepEqual(resolvePaymentProofSubmission({
  deletedAt: null,
  paymentStatus: "paid",
  paymentProvider: "alipay",
  paymentReference: "manual_qr"
}), { allowed: false, error: "order_state_changed" });
assert.deepEqual(resolvePaymentProofSubmission({
  deletedAt: null,
  paymentStatus: "unpaid",
  paymentProvider: "stripe",
  paymentReference: "pi_123"
}), { allowed: false, error: "invalid_payment_method" });
assert.deepEqual(resolvePaymentProofSubmission({
  deletedAt: null,
  paymentStatus: "unpaid",
  paymentProvider: "wechat_pay",
  paymentReference: "manual_qr"
}), { allowed: true });

const adminActions = readFileSync("src/lib/admin/order-actions.ts", "utf8");
const paymentActions = readFileSync("src/lib/payment-actions.ts", "utf8");
const orderActions = readFileSync("src/lib/order-actions.ts", "utf8");
const transition = readFileSync("src/lib/payments/order-payment-transition.ts", "utf8");
const proofStorage = readFileSync("src/lib/uploads/payment-proof-storage.ts", "utf8");
const adminList = readFileSync("src/app/admin/orders/page.tsx", "utf8");
const adminDetail = readFileSync("src/app/admin/orders/[id]/page.tsx", "utf8");

const statusSource = adminActions.slice(
  adminActions.indexOf("export async function updateAdminOrderStatus"),
  adminActions.indexOf("export async function updateAdminOrderManagement")
);
assert.ok(statusSource.indexOf("lockOrderForUpdate(tx, id)") < statusSource.indexOf("resolvePaymentStatusWrite({"));
assert.ok(statusSource.indexOf("resolvePaymentStatusWrite({") < statusSource.indexOf("data: { status, paymentStatus }"));
assert.match(statusSource, /currentPaymentStatus: previousOrder\.paymentStatus/);
assert.match(statusSource, /updatedOrder\.paymentStatus !== "paid"/);
assert.match(statusSource, /outcome: paymentWrite\.error/);
assert.match(statusSource, /paid_status_irreversible/);

const trashSource = adminActions.slice(
  adminActions.indexOf("export async function deleteAdminOrder"),
  adminActions.indexOf("export async function restoreAdminOrder")
);
assert.ok(trashSource.indexOf("lockOrderForUpdate(tx, id)") < trashSource.indexOf("canMoveOrderToTrash(lockedOrder)"));
assert.ok(trashSource.indexOf("canMoveOrderToTrash(lockedOrder)") < trashSource.indexOf("data: { deletedAt }"));
assert.ok(trashSource.indexOf("data: { deletedAt }") < trashSource.indexOf("releaseOrderCouponReservation({"));
assert.match(trashSource, /lockedOrder\.paymentStatus !== "paid"/);
assert.match(trashSource, /payment_completed_during_action/);
assert.match(trashSource, /tx\.auditLog\.create/);
assert.doesNotMatch(trashSource, /prisma\.order\.findUnique/);

const qrSource = paymentActions.slice(
  paymentActions.indexOf("export async function selectManualQrPayment"),
  paymentActions.indexOf("export async function selectManualQrPayment") + 7000
);
assert.ok(qrSource.indexOf("lockOrderForUpdate(tx, orderId)") < qrSource.indexOf("resolveManualQrSelection(lockedOrder)"));
assert.ok(qrSource.indexOf("resolveManualQrSelection(lockedOrder)") < qrSource.indexOf("assertOrderCouponReservationPayable({ orderId, client: tx })"));
assert.ok(qrSource.indexOf("assertOrderCouponReservationPayable({ orderId, client: tx })") < qrSource.indexOf("paymentProvider: provider"));
assert.match(qrSource, /selection\.outcome === "order_already_paid"/);
assert.match(qrSource, /error=order_state_changed/);

const proofSource = orderActions.slice(orderActions.indexOf("export async function submitPaymentProof"));
assert.ok(proofSource.indexOf("savePaymentProofImage(paymentProofFile)") < proofSource.indexOf("lockOrderForUpdate(tx, currentOrder.id)"));
assert.ok(proofSource.indexOf("lockOrderForUpdate(tx, currentOrder.id)") < proofSource.indexOf("resolvePaymentProofSubmission(lockedOrder)"));
assert.ok(proofSource.indexOf("resolvePaymentProofSubmission(lockedOrder)") < proofSource.indexOf("paymentReviewStatus: \"submitted\""));
assert.match(proofSource, /assertOrderCouponReservationPayable\(\{[\s\S]*client: tx/);
assert.match(proofSource, /deletePaymentProofImage\(proofMetadata\.url\)/);
assert.match(proofSource, /proofOrderStateChanged/);

assert.match(proofStorage, /PAYMENT_PROOF_URL_PREFIX/);
assert.match(proofStorage, /assertSafeUploadPath/);
assert.match(proofStorage, /storedFileName !== path\.basename\(storedFileName\)/);
assert.match(proofStorage, /await unlink\(targetPath\)/);
assert.match(transition, /inventoryDeductedAt: true/);
assert.match(adminList, /payment_completed_during_action/);
assert.match(adminDetail, /paid_status_irreversible/);

console.log("Order/payment serialized write policy and source contracts passed.");
console.log("True lock interleavings still require a MySQL deployment test database.");
