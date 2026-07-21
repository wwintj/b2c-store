import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  dashboardStatusLabel,
  getDashboardDateRange,
  resolveDashboardMode,
  resolveLaunchDisplay,
  selectCurrencySafeRevenue,
  sortDashboardTasks
} from "../src/lib/admin/admin-dashboard-helpers";

assert.equal(resolveDashboardMode(true), "store", "enabled cart should use store mode");
assert.equal(resolveDashboardMode(false), "inquiry", "disabled cart should use inquiry mode");

const range = getDashboardDateRange(new Date("2026-07-21T13:45:00.000Z"), "UTC");
assert.equal(range.todayStart.toISOString(), "2026-07-21T00:00:00.000Z", "today must use the centralized UTC boundary");
assert.equal(range.tomorrowStart.toISOString(), "2026-07-22T00:00:00.000Z", "today should use a half-open calendar-day boundary");
assert.equal(range.sevenDaysStart.toISOString(), "2026-07-15T00:00:00.000Z", "seven-day range should include today and six preceding UTC dates");

const oneCurrency = selectCurrencySafeRevenue([
  { currency: "USD", orderCount: 2, total: "123.45" }
], "USD");
assert.deepEqual(oneCurrency, {
  kind: "revenue",
  currency: "USD",
  orderCount: 2,
  total: "123.45"
}, "single default currency can display revenue");

const mixedCurrencies = selectCurrencySafeRevenue([
  { currency: "USD", orderCount: 2, total: "123.45" },
  { currency: "EUR", orderCount: 1, total: "99.99" }
], "USD");
assert.deepEqual(mixedCurrencies, {
  kind: "orders",
  orderCount: 3,
  currencies: ["EUR", "USD"]
}, "mixed currencies must fall back to paid order count without summing amounts");

const emptyRevenue = selectCurrencySafeRevenue([], "CNY");
assert.deepEqual(emptyRevenue, {
  kind: "revenue",
  currency: "CNY",
  orderCount: 0,
  total: "0"
}, "no paid orders should remain a real zero in the configured default currency");

const tasks = sortDashboardTasks([
  { id: "config", label: "配置", description: "", status: "info", priority: "config" },
  { id: "business", label: "业务", description: "", status: "warning", priority: "business", count: 3 },
  { id: "warning", label: "提醒", description: "", status: "warning", priority: "warning" },
  { id: "blocker", label: "阻塞", description: "", status: "critical", priority: "blocker" }
]);
assert.deepEqual(tasks.map((task) => task.id), ["blocker", "warning", "business", "config"], "tasks must follow blocker, warning, business, config priority");
assert.equal(sortDashboardTasks(Array.from({ length: 12 }, (_, index) => ({
  id: `task-${index}`,
  label: `任务 ${index}`,
  description: "",
  status: "warning" as const,
  priority: "business" as const,
  count: index
}))).length, 8, "dashboard should cap prioritized tasks at eight");

assert.equal(resolveLaunchDisplay("not_ready", 1), "critical");
assert.equal(resolveLaunchDisplay("needs_attention", 0), "warning");
assert.equal(resolveLaunchDisplay("ready", 0), "compact");
assert.equal(resolveLaunchDisplay(null, 0), "unavailable");
assert.equal(dashboardStatusLabel("skipped"), "未启用", "skipped should use administrator-friendly copy");

const shellSource = readFileSync("src/components/admin-shell.tsx", "utf8");
const navigationSource = readFileSync("src/lib/admin/admin-navigation.ts", "utf8");
const pageSource = readFileSync("src/app/admin/page.tsx", "utf8");
const dashboardSource = readFileSync("src/lib/admin/admin-dashboard.ts", "utf8");

assert.match(navigationSource, /href: "\/admin", label: "站点总览"/, "sidebar should use the new overview name");
assert.doesNotMatch(navigationSource, /运营总览/, "legacy menu label must be removed");
assert.match(shellSource, /sections=\{adminNav\}/, "desktop and mobile navigation should consume the shared configuration");
assert.match(pageSource, /title="站点总览"/, "page title should be 站点总览");
assert.match(pageSource, /查看核心业务数据、待处理事项和站点健康状态。/, "page description should explain the new information architecture");
assert.doesNotMatch(pageSource, /min-h-\[260px\]/, "dashboard cards must not use the old fixed minimum height");
assert.doesNotMatch(pageSource, /Site Launch Status/, "dashboard UI should not mix the old English launch heading");
assert.match(pageSource, /当前没有需要优先处理的事项/, "tasks need a clear empty state");
assert.match(pageSource, /暂时无法读取该模块/, "module errors need an explicit unavailable state");
assert.match(dashboardSource, /paymentStatus: "paid"/, "revenue must use paid orders");
assert.match(dashboardSource, /status: \{ not: "cancelled" \}/, "revenue must exclude cancelled orders");
assert.match(dashboardSource, /createdAt: \{ gte: todayStart, lt: tomorrowStart \}/, "today orders must use the configured calendar day's half-open range");
assert.doesNotMatch(dashboardSource, /const dashboardTimeZone = "UTC"/, "dashboard timezone must come from site settings");
assert.doesNotMatch(dashboardSource, /按 UTC 自然日统计/, "dashboard copy must not claim a fixed UTC calendar day");
assert.match(pageSource, /dashboard\.timeZoneLabel/, "dashboard header must show the friendly timezone label");
assert.match(pageSource, /dashboard\.timeZone/, "dashboard header must show the IANA timezone identifier");
assert.match(dashboardSource, /take: 5/, "recent lists must be bounded");
assert.match(dashboardSource, /Promise\.all\(/, "independent dashboard reads should run in parallel");
assert.match(dashboardSource, /getSiteLaunchChecklist\(\{ mediaSummary: launchMediaSummary \}\)/, "dashboard should reuse its media summary for launch readiness");
assert.equal((dashboardSource.match(/getMediaSeoAuditData\(/g) ?? []).length, 1, "dashboard should calculate the media audit summary only once");

console.log("Admin dashboard overview checks passed.");
