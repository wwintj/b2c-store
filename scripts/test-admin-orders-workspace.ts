import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { canMoveOrderToTrash } from "../src/lib/admin/order-trash-policy";
import {
  adminOrderCreatedAtRange,
  buildAdminOrdersHref,
  buildAdminOrdersResultsHref,
  countActiveOrderAdvancedFilters,
  hasActiveOrderAdvancedFilters,
  isManualQrPaymentOrder,
  parseAdminOrderFilters,
  paymentReviewStatusLabel,
  safeAdminOrdersReturnTo
} from "../src/lib/admin/orders-ui";

const parsed = parseAdminOrderFilters({
  q: `  ${"x".repeat(120)}  `,
  status: "pending",
  paymentStatus: "paid",
  paymentProvider: "paypal",
  paymentReview: "approved",
  deleted: "deleted",
  sort: "oldest",
  page: "3",
  pageSize: "50",
  dateFrom: "2026-07-01",
  dateTo: "2026-07-22"
});
assert.equal(parsed.q.length, 100);
assert.equal(parsed.status, "pending");
assert.equal(parsed.paymentStatus, "paid");
assert.equal(parsed.paymentProvider, "paypal");
assert.equal(parsed.paymentReview, "approved");
assert.equal(parsed.deleted, "deleted");
assert.equal(parsed.sort, "oldest");
assert.equal(parsed.page, 3);
assert.equal(parsed.pageSize, 50);

const invalid = parseAdminOrderFilters({
  status: "unknown",
  paymentStatus: "unknown",
  paymentProvider: "unknown",
  paymentReview: "unknown",
  deleted: "all",
  sort: "amount_desc",
  page: "-2",
  pageSize: "100",
  dateFrom: "2026-02-31"
});
assert.deepEqual(invalid, {
  q: "",
  status: "all",
  paymentStatus: "all",
  paymentProvider: "all",
  paymentReview: "all",
  dateFrom: "",
  dateTo: "",
  deleted: "active",
  sort: "newest",
  page: 1,
  pageSize: 20
});

const href = buildAdminOrdersHref(parsed);
for (const key of ["q", "status", "paymentStatus", "paymentProvider", "paymentReview", "dateFrom", "dateTo", "deleted", "sort", "page", "pageSize"]) {
  assert.match(href, new RegExp(`[?&]${key}=`), `${key} should survive URL construction`);
}
assert.equal(buildAdminOrdersHref(parseAdminOrderFilters({})), "/admin/orders", "defaults should not add query noise");
assert.match(buildAdminOrdersResultsHref({ status: "pending", page: 2 }), /#orders-results$/);

for (const accepted of [
  "/admin/orders",
  "/admin/orders?status=pending&page=2",
  "/admin/orders?status=pending#orders-results"
]) assert.equal(safeAdminOrdersReturnTo(accepted), accepted);
for (const rejected of [
  "https://evil.example/admin/orders",
  "//evil.example/admin/orders",
  "javascript:alert(1)",
  "data:text/plain,hello",
  "/admin/orders-extra",
  "/admin/orders/123"
]) assert.equal(safeAdminOrdersReturnTo(rejected), "/admin/orders");

const defaultFilters = parseAdminOrderFilters({});
assert.equal(hasActiveOrderAdvancedFilters(defaultFilters), false);
assert.equal(hasActiveOrderAdvancedFilters({ ...defaultFilters, status: "pending" }), false);
assert.equal(hasActiveOrderAdvancedFilters({ ...defaultFilters, deleted: "deleted" }), false);
assert.equal(hasActiveOrderAdvancedFilters({ ...defaultFilters, page: 2 }), false);
for (const changed of [
  { q: "buyer" },
  { paymentStatus: "unpaid" as const },
  { paymentProvider: "stripe" as const },
  { paymentReview: "submitted" as const },
  { dateFrom: "2026-07-01" },
  { dateTo: "2026-07-22" },
  { sort: "oldest" as const },
  { pageSize: 50 as const }
]) assert.equal(hasActiveOrderAdvancedFilters({ ...defaultFilters, ...changed }), true);
assert.equal(countActiveOrderAdvancedFilters(parsed), 8);

const validRange = adminOrderCreatedAtRange({ dateFrom: "2026-07-01", dateTo: "2026-07-01" }, "Asia/Shanghai");
assert.equal(validRange?.gte?.toISOString(), "2026-06-30T16:00:00.000Z");
assert.equal(validRange?.lt?.toISOString(), "2026-07-01T16:00:00.000Z");
assert.equal(adminOrderCreatedAtRange({ dateFrom: "2026-07-22", dateTo: "2026-07-01" }, "UTC"), undefined);

const stripe = { paymentProvider: "stripe", paymentReference: "pi_123", paymentReviewStatus: "none" };
const paypal = { paymentProvider: "paypal", paymentReference: "capture_123", paymentReviewStatus: "none" };
const alipayNone = { paymentProvider: "alipay", paymentReference: "manual_qr", paymentReviewStatus: "none" };
const alipaySubmitted = { paymentProvider: "alipay", paymentReference: "manual_qr", paymentReviewStatus: "submitted" };
const wechatApproved = { paymentProvider: "wechat_pay", paymentReference: "manual_qr", paymentReviewStatus: "approved" };
assert.equal(isManualQrPaymentOrder(stripe), false);
assert.equal(paymentReviewStatusLabel(stripe), "不适用");
assert.equal(paymentReviewStatusLabel(paypal), "不适用");
assert.equal(paymentReviewStatusLabel(alipayNone), "未提交");
assert.equal(paymentReviewStatusLabel(alipaySubmitted), "待审核");
assert.equal(paymentReviewStatusLabel(wechatApproved), "已通过");

const trashBase = { paymentReviewStatus: "none", inventoryDeductedAt: null as Date | null };
assert.equal(canMoveOrderToTrash({ ...trashBase, status: "pending", paymentStatus: "unpaid" }), true);
assert.equal(canMoveOrderToTrash({ ...trashBase, status: "pending", paymentStatus: "paid" }), false);
assert.equal(canMoveOrderToTrash({ ...trashBase, status: "pending", paymentStatus: "unpaid", paymentReviewStatus: "submitted" }), false);
assert.equal(canMoveOrderToTrash({ ...trashBase, status: "pending", paymentStatus: "unpaid", inventoryDeductedAt: new Date() }), false);
assert.equal(canMoveOrderToTrash({ ...trashBase, status: "confirmed", paymentStatus: "unpaid" }), false);
assert.equal(canMoveOrderToTrash({ ...trashBase, status: "shipped", paymentStatus: "paid" }), false);
assert.equal(canMoveOrderToTrash({ ...trashBase, status: "completed", paymentStatus: "paid" }), true);
assert.equal(canMoveOrderToTrash({ ...trashBase, status: "cancelled", paymentStatus: "refunded" }), true);

const pageSource = readFileSync("src/app/admin/orders/page.tsx", "utf8");
const detailSource = readFileSync("src/app/admin/orders/[id]/page.tsx", "utf8");
const actionSource = readFileSync("src/lib/admin/order-actions.ts", "utf8");
const trashButtonSource = readFileSync("src/components/admin/order-trash-button.tsx", "utf8");

assert.match(pageSource, /title="全部订单"/);
assert.doesNotMatch(pageSource, /take:\s*200/);
assert.match(pageSource, /prisma\.order\.count\(\{ where \}\)/);
assert.match(pageSource, /skip:\s*\(page - 1\) \* filters\.pageSize/);
assert.match(pageSource, /take:\s*filters\.pageSize/);
assert.match(pageSource, /Math\.min\(filters\.page, totalPages\)/);
assert.match(pageSource, /_count:\s*\{ select: \{ items: true \} \}/);
assert.match(pageSource, /take:\s*1,[\s\S]*productName: true, productType: true, quantity: true/);
for (const field of ["orderNumber", "name", "email", "phone", "couponCode", "trackingNumber", "paymentReference"]) {
  assert.match(pageSource, new RegExp(`\\{ ${field}: \\{ contains: filters\\.q \\} \\}`));
}
for (const heading of ["订单", "客户", "商品", "金额", "支付", "订单状态", "操作"]) {
  assert.match(pageSource, new RegExp(`>${heading}<`));
}
assert.doesNotMatch(pageSource, /DeleteOrderButton|OrderTrashButton|min-w-\[1160px\]/);
assert.match(pageSource, /hidden overflow-x-auto rounded-xl border lg:block/);
assert.match(pageSource, /space-y-3 lg:hidden/);
assert.match(pageSource, /RestoreOrderButton/);
assert.match(pageSource, /id="orders-results"/);
assert.match(pageSource, /clearQueryParams=\{\["error", "trashedSuccess", "restoredSuccess"\]\}/);

const deleteStart = actionSource.indexOf("export async function deleteAdminOrder");
const restoreStart = actionSource.indexOf("export async function restoreAdminOrder");
const fulfillmentStart = actionSource.indexOf("export async function updateAdminOrderItemFulfillment");
const trashAction = actionSource.slice(deleteStart, restoreStart);
const restoreAction = actionSource.slice(restoreStart, fulfillmentStart);
assert.ok(trashAction.indexOf("lockOrderForUpdate(tx, id)") < trashAction.indexOf("canMoveOrderToTrash(lockedOrder)"));
assert.match(trashAction, /data: \{ deletedAt \}/);
assert.match(trashAction, /releaseOrderCouponReservation/);
assert.match(trashAction, /reason: "deleted"/);
assert.doesNotMatch(trashAction, /deductInventoryForOrder|restoreInventoryForOrder|notifyCustomer|notifyAdmin/);
assert.match(trashAction, /action: "move_order_to_trash"/);
assert.match(trashAction, /payment_completed_during_action/);
assert.match(trashAction, /returnTo/);
assert.match(restoreAction, /data: \{ deletedAt: null \}/);
assert.match(restoreAction, /action: "restore_order"/);
assert.doesNotMatch(restoreAction, /deductInventoryForOrder|restoreInventoryForOrder|notifyCustomer|notifyAdmin/);
assert.match(restoreAction, /if \(order\.deletedAt\)/, "restore should be idempotent");
assert.match(trashButtonSource, /role="alertdialog"/);
assert.doesNotMatch(trashButtonSource, /window\.confirm/);

assert.match(detailSource, /safeAdminOrdersReturnTo\(rawReturnTo\)/);
assert.match(detailSource, /<Link href=\{returnTo\}>返回订单列表<\/Link>/);
assert.match(detailSource, /clearQueryParams=\{\["saved", "error"\]\}/);
assert.doesNotMatch(detailSource, /DeleteOrderButton/);
assert.match(detailSource, /OrderTrashButton orderId=\{order\.id\} returnTo=\{returnTo\}/);
assert.match(detailSource, /RestoreOrderButton orderId=\{order\.id\} returnTo=\{returnTo\}/);
assert.equal((detailSource.match(/<form\b/g) ?? []).length, (detailSource.match(/name="returnTo"/g) ?? []).length, "every inline detail form must preserve returnTo");
assert.match(actionSource, /returnToFrom\(formData\)/);
assert.match(actionSource, /buildAdminOrderDetailHref/);
assert.match(actionSource, /transitionOrderToPaidInTransaction/);
assert.match(actionSource, /reason: "cancelled"/);

console.log("Admin orders workspace checks passed.");
