import assert from "node:assert/strict";
import {
  filterSeoChecksByModule,
  groupSeoChecks,
  isCriticalSeoCheck,
  normalizeSeoAdminModule,
  seoAdminModuleOptions,
  splitActionableSeoChecks
} from "../src/lib/admin/seo-check-classification";
import type { SeoCheckItem, SeoCheckSeverity } from "../src/lib/admin/seo-checker";

function item(id: string, severity: SeoCheckSeverity, module = "Open Graph"): SeoCheckItem {
  return { id, severity, module, title: id, message: id, fixHref: "/admin/seo/settings" };
}

const error = item("any-error", "error");
const ordinaryWarning = item("default-og-image", "warning");
const indexingWarning = item("indexing-enabled", "warning", "基础设置");
const robotsFailure = item("robots-public-block", "error", "Robots");

assert.equal(isCriticalSeoCheck(error), true);
assert.equal(isCriticalSeoCheck(indexingWarning), true);
assert.equal(isCriticalSeoCheck(robotsFailure), true);
assert.equal(isCriticalSeoCheck(ordinaryWarning), false);

const split = splitActionableSeoChecks([error, ordinaryWarning, indexingWarning, robotsFailure]);
assert.deepEqual(split.critical.map((check) => check.id), ["any-error", "indexing-enabled", "robots-public-block"]);
assert.deepEqual(split.other.map((check) => check.id), ["default-og-image"]);
assert.equal(new Set([...split.critical, ...split.other].map((check) => check.id)).size, 4);

const groups = groupSeoChecks([
  item("structured", "pass", "结构化数据"),
  item("canonical", "pass", "Canonical"),
  item("metadata", "pass", "Metadata"),
  item("robots", "pass", "Robots"),
  item("sitemap", "pass", "Sitemap"),
  item("site", "pass", "基础设置")
]);
assert.deepEqual(groups.map((group) => group.label), [
  "站点与索引",
  "Sitemap",
  "Robots 与 Noindex",
  "Metadata 与 Open Graph",
  "Canonical 与多语言",
  "结构化数据"
]);
assert.deepEqual(seoAdminModuleOptions.map((option) => option.id), [
  "all", "site", "sitemap", "crawl", "metadata", "international", "structured"
]);
assert.equal(normalizeSeoAdminModule("unknown"), "all");
assert.deepEqual(filterSeoChecksByModule([
  item("metadata", "pass", "Metadata"),
  item("canonical", "pass", "Canonical")
], "metadata").map((check) => check.id), ["metadata"]);

console.log("SEO check classification tests passed.");
