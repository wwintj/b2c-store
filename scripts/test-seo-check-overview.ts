import assert from "node:assert/strict";
import { normalizeSeoAdminModule } from "../src/lib/admin/seo-check-classification";
import {
  buildSeoCheckOverview,
  buildSeoSiteCheckHref,
  filterSeoSiteChecks,
  normalizeSeoCheckStatus,
  normalizeSeoCheckView
} from "../src/lib/admin/seo-check-workspace";
import type { SeoCheckItem, SeoEntityIssue } from "../src/lib/admin/seo-checker";

function check(id: string, severity: SeoCheckItem["severity"], module = "Open Graph"): SeoCheckItem {
  return { id, severity, module, title: id, message: `${id} message`, fixHref: "/admin/seo/settings" };
}

function entity(id: string, status: SeoEntityIssue["status"], issueCount: number): SeoEntityIssue {
  return { id, title: id, slug: id, status, issueCount, suggestions: issueCount ? ["issue"] : [] };
}

assert.equal(normalizeSeoCheckView(), "overview");
assert.equal(normalizeSeoCheckView("invalid"), "overview");
assert.equal(normalizeSeoCheckView("overview"), "overview");
assert.equal(normalizeSeoCheckView("site"), "site");
assert.equal(normalizeSeoCheckView("live"), "live");
assert.equal(normalizeSeoCheckStatus(), "actionable");
assert.equal(normalizeSeoCheckStatus("invalid"), "actionable");
assert.equal(normalizeSeoAdminModule("invalid"), "all");
assert.equal(normalizeSeoAdminModule("metadata"), "metadata");
assert.equal(
  buildSeoSiteCheckHref("warning", "metadata"),
  "/admin/seo/check?view=site&module=metadata&status=warning"
);

const siteError = check("site-error", "error", "基础设置");
const criticalWarning = check("indexing-enabled", "warning", "基础设置");
const ordinaryWarning = check("default-og-image", "warning", "Open Graph");
const metadataPass = check("metadata-pass", "pass", "Metadata");
const filtered = filterSeoSiteChecks(
  [siteError, criticalWarning, ordinaryWarning, metadataPass],
  "warning",
  "metadata"
);
assert.deepEqual(filtered.map((item) => item.id), ["default-og-image"]);

const overview = buildSeoCheckOverview({
  score: 74,
  errorCount: 1,
  warningCount: 2,
  checks: [siteError, criticalWarning, ordinaryWarning, metadataPass],
  productIssues: [entity("product-error", "错误", 2), entity("product-warning", "警告", 1)],
  blogIssues: [entity("blog-error", "错误", 3), entity("blog-pass", "通过", 0)]
}, {
  totalImages: 12,
  issueCounts: { "missing-alt": 2, "bad-file-name": 1 },
  statusCounts: { poor: 0, needs_attention: 3, good: 9 }
});

assert.equal(overview.site.score, 74);
assert.equal(overview.products.needsWork, 2);
assert.equal(overview.products.critical, 1);
assert.equal(overview.blog.needsWork, 1);
assert.equal(overview.blog.critical, 1);
assert.equal(overview.media.issueCount, 3);
assert.equal(overview.contentNeedsWork, 6);
assert(overview.urgentItems.some((item) => item.id === "site:site-error"));
assert(overview.urgentItems.some((item) => item.id === "site:indexing-enabled"));
assert(!overview.urgentItems.some((item) => item.id === "site:default-og-image"), "ordinary warnings must not enter urgent site items");
assert(overview.urgentItems.some((item) => item.id === "products"));
assert(overview.urgentItems.some((item) => item.id === "blog"));
assert(!overview.urgentItems.some((item) => item.id === "media"), "media without poor status must stay out of urgent items");
assert(overview.nextSteps.length <= 4);
assert(overview.nextSteps.some((item) => item.id === "live"), "live verification must always remain available");

const healthy = buildSeoCheckOverview({
  score: 100,
  errorCount: 0,
  warningCount: 0,
  checks: [check("healthy", "pass", "基础设置")],
  productIssues: [entity("product", "通过", 0)],
  blogIssues: [entity("blog", "通过", 0)]
}, {
  totalImages: 1,
  issueCounts: {},
  statusCounts: { poor: 0, needs_attention: 0, good: 1 }
});
assert.deepEqual(healthy.urgentItems, []);
assert.deepEqual(healthy.nextSteps.map((item) => item.id), ["live"]);

console.log("SEO check overview tests passed.");
