import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  "prisma/migrations/20260723100000_add_coupon_lifecycle/migration.sql",
  "utf8"
);

const createGuard = migration.indexOf("CREATE TEMPORARY TABLE `_coupon_redemption_order_guard`");
const insertGuard = migration.indexOf("INSERT INTO `_coupon_redemption_order_guard`");
const dropGuard = migration.indexOf("DROP TEMPORARY TABLE `_coupon_redemption_order_guard`");
const firstPermanentDdl = migration.search(/(?:ALTER TABLE|CREATE TABLE) `(?!_coupon_redemption_order_guard)/);

assert.ok(createGuard >= 0, "migration must create the duplicate-order guard");
assert.ok(createGuard < insertGuard && insertGuard < dropGuard, "guard statements must stay ordered");
assert.ok(dropGuard < firstPermanentDdl, "guard must finish before the first permanent DDL");

const guardSql = migration.slice(createGuard, firstPermanentDdl);
assert.match(guardSql, /UNIQUE INDEX `_coupon_redemption_order_guard_orderId_key` \(`orderId`\)/);
assert.match(guardSql, /SELECT `orderId`\s+FROM `coupon_redemptions`/);
assert.doesNotMatch(guardSql, /\b(?:DELETE|UPDATE)\b/i, "guard must not repair or remove business data");
assert.match(migration, /ADD UNIQUE INDEX `coupon_redemptions_orderId_key`\(`orderId`\)/);

console.log("Coupon migration duplicate-order guard checks passed.");
