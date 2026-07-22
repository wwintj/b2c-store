import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  assertCouponDateRange,
  parseBrowserLocalDateTime,
  parseCouponLimit,
  validateCouponCode
} from "../src/lib/coupons/coupon-admin-validation";

assert.equal(validateCouponCode(" welcome_10 "), "WELCOME_10");
for (const invalid of ["AB", "A".repeat(33), "BAD CODE", "CODE!", "中文"]) {
  assert.throws(() => validateCouponCode(invalid), /invalid_code/);
}
assert.equal(parseCouponLimit("", "invalid_usage_limit"), null);
assert.equal(parseCouponLimit("1", "invalid_usage_limit"), 1);
for (const invalid of ["0", "-1", "1.5"]) {
  assert.throws(() => parseCouponLimit(invalid, "invalid_usage_limit"), /invalid_usage_limit/);
  assert.throws(() => parseCouponLimit(invalid, "invalid_per_user_limit"), /invalid_per_user_limit/);
}

const local = parseBrowserLocalDateTime("2026-07-23T10:30", -480);
assert.equal(local?.toISOString(), "2026-07-23T02:30:00.000Z");
assert.doesNotThrow(() => assertCouponDateRange(new Date("2026-01-01"), new Date("2026-01-02")));
assert.throws(() => assertCouponDateRange(new Date("2026-01-01"), new Date("2026-01-01")), /invalid_dates/);

const form = readFileSync("src/components/admin/coupon-form.tsx", "utf8");
const actions = readFileSync("src/lib/admin/coupon-actions.ts", "utf8");
const list = readFileSync("src/app/admin/coupons/page.tsx", "utf8");
const detail = readFileSync("src/app/admin/coupons/[id]/page.tsx", "utf8");

assert.match(form, /pattern="\[A-Z0-9_-\]\{3,32\}"/);
assert.match(form, /name="usageLimit"[\s\S]*min="1"/);
assert.match(form, /name="perUserLimit"[\s\S]*min="1"/);
assert.match(form, /type === "percentage"/);
assert.match(form, /name="timezoneOffset"/);
assert.match(form, /coreFieldsLocked/);
assert.match(form, /enabledCurrencies\.map/);
assert.match(actions, /type === "percentage"[\s\S]*: null/);
assert.match(actions, /beforeCoupon\.usageCount > 0/);
assert.match(actions, /beforeCoupon\.usageCount \+ beforeCoupon\.reservedCount/);
assert.match(actions, /usage\.reservedCount \+ usage\.consumedCount/);
assert.match(actions, /redemptionCount > 0 \|\| customerUsageCount > 0/);
assert.doesNotMatch(actions, /message\.includes\("Unique constraint"\)/);

for (const label of ["生效中", "待开始", "已用完", "已过期", "已停用", "当前预留", "已核销"]) {
  assert.ok(list.includes(label));
}
for (const label of ["当前状态", "已预留", "已核销", "已释放", "剩余可用", "最近使用记录"]) {
  assert.ok(detail.includes(label));
}
assert.match(detail, /\/admin\/orders\/\$\{redemption\.order\.id\}/);

console.log("Coupon admin validation and workspace checks passed.");
