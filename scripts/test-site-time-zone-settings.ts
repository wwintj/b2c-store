import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { getDashboardDateRange } from "../src/lib/admin/admin-dashboard-helpers";
import {
  defaultSiteTimeZone,
  getZonedCalendarDate,
  isValidIanaTimeZone,
  normalizeSiteTimeZone,
  siteTimeZoneLabel,
  siteTimeZoneOptions,
  zonedDateTimeToUtc
} from "../src/lib/site-time-zone";

assert.equal(defaultSiteTimeZone, "Asia/Shanghai");
assert.equal(normalizeSiteTimeZone(" Asia/Singapore "), "Asia/Singapore");
assert.equal(normalizeSiteTimeZone(""), defaultSiteTimeZone);
assert.equal(normalizeSiteTimeZone("Invalid/Zone"), defaultSiteTimeZone);
assert.equal(normalizeSiteTimeZone("A".repeat(101)), defaultSiteTimeZone);
assert.equal(isValidIanaTimeZone("America/New_York"), true);
assert.equal(isValidIanaTimeZone("javascript:alert(1)"), false);
assert.equal(siteTimeZoneLabel("Asia/Shanghai"), "中国标准时间");
assert.equal(siteTimeZoneLabel("Asia/Bangkok"), "Asia/Bangkok");
assert.equal(siteTimeZoneOptions.length, 16, "the admin select should expose the agreed common timezone list");

const utc = getDashboardDateRange(new Date("2026-07-21T13:45:00.000Z"), "UTC");
assert.equal(utc.todayStart.toISOString(), "2026-07-21T00:00:00.000Z");
assert.equal(utc.tomorrowStart.toISOString(), "2026-07-22T00:00:00.000Z");
assert.equal(utc.sevenDaysStart.toISOString(), "2026-07-15T00:00:00.000Z");

const shanghai = getDashboardDateRange(new Date("2026-07-21T00:30:00.000Z"), "Asia/Shanghai");
assert.equal(shanghai.todayStart.toISOString(), "2026-07-20T16:00:00.000Z");
assert.equal(shanghai.tomorrowStart.toISOString(), "2026-07-21T16:00:00.000Z");
assert.equal(shanghai.sevenDaysStart.toISOString(), "2026-07-14T16:00:00.000Z");
assert.equal(
  getDashboardDateRange(new Date("2026-07-20T17:00:00.000Z"), "Asia/Shanghai").todayStart.toISOString(),
  "2026-07-20T16:00:00.000Z"
);
assert.equal(
  getDashboardDateRange(new Date("2026-07-21T00:30:00.000Z"), "Invalid/Zone").todayStart.toISOString(),
  shanghai.todayStart.toISOString(),
  "an invalid stored timezone must fall back without breaking the dashboard"
);

const singapore = getDashboardDateRange(new Date("2026-07-21T00:30:00.000Z"), "Asia/Singapore");
assert.equal(singapore.todayStart.toISOString(), "2026-07-20T16:00:00.000Z");
assert.equal(normalizeSiteTimeZone("Asia/Singapore"), "Asia/Singapore", "equivalent offsets must not rewrite the IANA identifier");

const newYorkSummer = getDashboardDateRange(new Date("2026-07-21T12:00:00.000Z"), "America/New_York");
assert.equal(newYorkSummer.todayStart.toISOString(), "2026-07-21T04:00:00.000Z");
assert.equal(newYorkSummer.tomorrowStart.toISOString(), "2026-07-22T04:00:00.000Z");
assert.equal(newYorkSummer.sevenDaysStart.toISOString(), "2026-07-15T04:00:00.000Z");

const newYorkWinter = getDashboardDateRange(new Date("2026-01-15T12:00:00.000Z"), "America/New_York");
assert.equal(newYorkWinter.todayStart.toISOString(), "2026-01-15T05:00:00.000Z");
assert.equal(newYorkWinter.tomorrowStart.toISOString(), "2026-01-16T05:00:00.000Z");
assert.equal(newYorkWinter.sevenDaysStart.toISOString(), "2026-01-09T05:00:00.000Z");

const newYorkDstStart = getDashboardDateRange(new Date("2026-03-08T16:00:00.000Z"), "America/New_York");
assert.equal(newYorkDstStart.todayStart.toISOString(), "2026-03-08T05:00:00.000Z");
assert.equal(newYorkDstStart.tomorrowStart.toISOString(), "2026-03-09T04:00:00.000Z");
assert.equal(
  newYorkDstStart.tomorrowStart.getTime() - newYorkDstStart.todayStart.getTime(),
  23 * 60 * 60 * 1000,
  "the spring-forward local day must be 23 hours"
);

assert.deepEqual(
  getZonedCalendarDate(new Date("2026-07-20T17:00:00.000Z"), "Asia/Shanghai"),
  { year: 2026, month: 7, day: 21 }
);
assert.equal(
  zonedDateTimeToUtc({ year: 2026, month: 7, day: 21 }, "Asia/Shanghai").toISOString(),
  "2026-07-20T16:00:00.000Z"
);

const settingsSource = readFileSync("src/lib/settings/site-settings.ts", "utf8");
const actionsSource = readFileSync("src/lib/settings/site-settings-actions.ts", "utf8");
const formSource = readFileSync("src/components/admin/site-settings-form.tsx", "utf8");
const settingsPageSource = readFileSync("src/app/admin/settings/site/page.tsx", "utf8");
const dashboardSource = readFileSync("src/lib/admin/admin-dashboard.ts", "utf8");
const dashboardHelperSource = readFileSync("src/lib/admin/admin-dashboard-helpers.ts", "utf8");

assert.match(settingsSource, /siteTimeZone: defaultSiteTimeZone/);
assert.match(settingsSource, /getSettingValue\(siteTimeZoneSettingKey\)/);
assert.match(actionsSource, /normalizeSiteTimeZone\(formData\.get\("siteTimeZone"\)\)/);
assert.match(actionsSource, /siteTimeZone,/);
assert.match(actionsSource, /基础设置、站点时区和社群媒体链接已保存。/);
assert.match(formSource, /name="siteTimeZone"/);
assert.match(formSource, /数据库仍以 UTC 保存/);
assert.match(settingsPageSource, /siteTimeZone=\{settings\.siteTimeZone\}/);
assert.match(dashboardSource, /getSiteSettings\(\)/);
assert.match(dashboardSource, /timeZone: string/);
assert.doesNotMatch(dashboardSource, /const dashboardTimeZone = "UTC"/);
assert.doesNotMatch(dashboardSource, /按 UTC 自然日统计/);
assert.doesNotMatch(dashboardHelperSource, /setUTCHours\(0, 0, 0, 0\)/);

console.log("Site timezone settings and dashboard calendar boundary checks passed.");
