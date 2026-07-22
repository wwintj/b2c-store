import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const schema = readFileSync("prisma/schema.prisma", "utf8");
const migration = readFileSync(
  "prisma/migrations/20260723100000_add_coupon_lifecycle/migration.sql",
  "utf8"
);

for (const field of [
  "reservedCount",
  "status",
  "reservedAt",
  "reservationExpiresAt",
  "consumedAt",
  "releasedAt",
  "releaseReason",
  "identityType",
  "identityHash"
]) assert.match(schema, new RegExp(`\\b${field}\\b`));

assert.match(schema, /@@unique\(\[orderId\]\)/);
assert.match(schema, /model CouponCustomerUsage/);
assert.match(schema, /@@unique\(\[couponId, identityType, identityHash\]\)/);
assert.match(schema, /customerUsages\s+CouponCustomerUsage\[\]/);

for (const fragment of [
  "ADD COLUMN `reserved_count`",
  "ADD COLUMN `status`",
  "ADD COLUMN `reservation_expires_at`",
  "CREATE TABLE `coupon_customer_usage`",
  "SHA2(`redemption`.`userId`, 256)",
  "SHA2(LOWER(TRIM(`redemption`.`email`)), 256)",
  "`order_record`.`paymentStatus` = 'paid' THEN 'consumed'",
  "`order_record`.`status` = 'cancelled'",
  "`order_record`.`deletedAt` IS NOT NULL",
  "`redemption`.`status` = 'consumed'",
  "`redemption`.`status` = 'reserved'",
  "ADD UNIQUE INDEX `coupon_redemptions_orderId_key`"
]) assert.ok(migration.includes(fragment), `migration should contain ${fragment}`);

assert.match(migration, /`reservation_expires_at` = NULL/);
assert.match(migration, /SUM\(CASE WHEN `status` = 'reserved' THEN 1 ELSE 0 END\)/);
assert.match(migration, /SUM\(CASE WHEN `status` = 'consumed' THEN 1 ELSE 0 END\)/);

console.log("Coupon schema and migration checks passed.");
