import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { groupMediaSeoUsageDrafts } from "../src/lib/admin/media-seo-audit-model";
import {
  buildMediaSeoAuditHref,
  buildMediaSeoAuditResultsHref,
  countActiveMediaSeoAdvancedFilters,
  hasActiveMediaSeoAdvancedFilters,
  mediaSeoIssueOptions,
  parseMediaSeoAuditFilters,
  safeMediaSeoAuditReturnTo,
  toggleMediaSeoAuditFilter
} from "../src/lib/admin/media-seo-audit-ui";
import { updateProductMetadataMediaLocalizedSeo } from "../src/lib/admin/product-metadata-media-seo";
import {
  auditMediaSeoFile,
  auditMediaSeoQuality
} from "../src/lib/media-seo-quality";

const optimizedResponsive = {
  original: { width: 1200, height: 800, sizeBytes: 500_000, format: "jpeg" },
  expectedWidths: [320, 640],
  variants: [
    { width: 320, height: 213, sizeBytes: 40_000, format: "webp", mimeType: "image/webp", url: "/uploads/media/images/variants/a-320w.webp" },
    { width: 640, height: 427, sizeBytes: 90_000, format: "webp", mimeType: "image/webp", url: "/uploads/media/images/variants/a-640w.webp" }
  ]
};

function quickIssuesFromSource(source: string) {
  const block = source.match(/const quickIssues:[\s\S]*?= \[([\s\S]*?)\];/)?.[1] ?? "";
  return Array.from(block.matchAll(/issue: "([^"]+)"/g), (match) => match[1]);
}

async function run() {
  const grouped = groupMediaSeoUsageDrafts([
    { source: "library", id: "library", url: "/uploads/media/images/shared.jpg?v=1" },
    { source: "productImage", id: "product-a", url: "https://store.example/uploads/media/images/shared.jpg" },
    { source: "productImage", id: "product-b", url: "/uploads//media/images/shared.jpg#preview" }
  ]);
  assert.equal(grouped.length, 1, "one canonical file must create one technical audit group");
  assert.equal(grouped[0].contexts.length, 3, "library and two products must remain independent usage contexts");
  assert.deepEqual(grouped[0].contexts.map((item) => item.id), ["library", "product-a", "product-b"]);

  const badWithRecommendation = auditMediaSeoFile({
    fileName: "IMG_8273.jpg",
    recommendedFileName: "premium-product.jpg",
    contentType: "image/jpeg",
    size: 500_000,
    responsive: optimizedResponsive
  });
  const badWithoutRecommendation = auditMediaSeoFile({
    fileName: "IMG_8273.jpg",
    contentType: "image/jpeg",
    size: 500_000,
    responsive: optimizedResponsive
  });
  assert.ok(badWithRecommendation.issues.some((issue) => issue.type === "bad-file-name"));
  assert.equal(badWithRecommendation.score, badWithoutRecommendation.score, "recommended name must not improve actual filename score");
  assert.equal(badWithRecommendation.suggestedFileName, "premium-product.jpg", "recommended name remains a suggestion source");

  const noCaption = auditMediaSeoQuality({
    fileName: "premium-product.jpg",
    alt: "Premium consulting service product image",
    title: "Premium consulting service",
    caption: "",
    description: "A detailed image showing the premium consulting service.",
    contentType: "image/jpeg",
    size: 500_000,
    responsive: optimizedResponsive
  });
  assert.equal(noCaption.status, "good", "missing caption alone must not make a healthy image poor");
  assert.equal(noCaption.accessibilityScore, 100);
  assert.ok(noCaption.contentScore < 100);
  assert.equal(noCaption.technicalScore, 100);

  const missingAlt = auditMediaSeoQuality({
    fileName: "premium-product.jpg",
    alt: "",
    title: "Premium consulting service",
    caption: "Product overview",
    description: "A detailed image showing the premium consulting service.",
    contentType: "image/jpeg",
    size: 500_000,
    responsive: optimizedResponsive
  });
  assert.equal(missingAlt.accessibilityScore, 0);
  assert.equal(missingAlt.status, "poor", "missing ALT remains a severe quality problem");
  assert.ok(missingAlt.issues.some((issue) => issue.type === "missing-alt" && issue.severity === "failed"));

  const missingDelivery = auditMediaSeoQuality({
    fileName: "premium-product.jpg",
    alt: "Premium consulting service product image",
    title: "Premium consulting service",
    caption: "Product overview",
    description: "A detailed image showing the premium consulting service.",
    contentType: "image/jpeg",
    size: 500_000,
    responsive: { expectedWidths: [320, 640], variants: [] }
  });
  assert.ok(missingDelivery.technicalScore < noCaption.technicalScore);
  assert.ok(missingDelivery.issues.some((issue) => issue.type === "missing-optimized-variants"));

  const initialMetadata = {
    untouched: { enabled: true },
    media: [
      { id: "target", url: "/uploads/products/images/target.jpg", kind: "image", custom: "keep", localizedSeo: { zh: { alt: "旧中文", title: "", caption: "", description: "" } } },
      { id: "other", url: "/uploads/products/images/other.jpg", kind: "image", localizedSeo: { en: { alt: "Other", title: "", caption: "", description: "" } } }
    ]
  };
  const zhUpdate = updateProductMetadataMediaLocalizedSeo({
    metadata: initialMetadata,
    mediaId: "target",
    locale: "zh",
    entry: { alt: "新中文 ALT", title: "中文标题", caption: "", description: "中文描述" }
  });
  assert.ok(zhUpdate);
  assert.equal(zhUpdate.localizedSeo.zh?.alt, "新中文 ALT");
  assert.equal(((zhUpdate.metadata as Record<string, unknown>).untouched as { enabled: boolean }).enabled, true);
  const zhMedia = zhUpdate.metadata.media as Array<Record<string, unknown>>;
  assert.equal(zhMedia[0].url, "/uploads/products/images/target.jpg", "localized SEO must never change the file URL");
  assert.equal(zhMedia[0].custom, "keep");
  assert.deepEqual(zhMedia[1], initialMetadata.media[1], "non-target media must remain unchanged");

  const allUpdate = updateProductMetadataMediaLocalizedSeo({
    metadata: zhUpdate.metadata,
    mediaId: "target",
    entries: {
      en: { alt: "English ALT", title: "English title", caption: "", description: "English description" },
      es: { alt: "ALT español", title: "Título", caption: "", description: "Descripción" }
    },
    recommendedFileName: "premium-product.jpg"
  });
  assert.ok(allUpdate);
  assert.equal(allUpdate.localizedSeo.zh?.alt, "新中文 ALT", "batch save must preserve untouched locales");
  assert.equal(allUpdate.localizedSeo.en?.alt, "English ALT");
  assert.equal(allUpdate.localizedSeo.es?.alt, "ALT español");
  assert.equal((allUpdate.metadata.media as Array<Record<string, unknown>>)[0].recommendedFileName, "premium-product.jpg");
  assert.equal(updateProductMetadataMediaLocalizedSeo({ metadata: initialMetadata, mediaId: "missing", entries: {} }), null);

  const filters = parseMediaSeoAuditFilters({
    q: `  ${"x".repeat(120)}  `,
    productId: "product-1",
    source: "productMetadata",
    status: "needs_attention",
    issue: "missing-webp-variants",
    delivery: "incomplete",
    locale: "zh",
    sort: "largest",
    page: "4",
    pageSize: "50",
    open: "/uploads/media/images/a.jpg"
  }, ["en", "zh"], "en");
  assert.equal(filters.q.length, 100);
  assert.equal(filters.page, 4);
  assert.equal(filters.pageSize, 50);
  assert.equal(filters.locale, "zh");
  assert.equal(parseMediaSeoAuditFilters({ pageSize: "100", locale: "fr", issue: "invalid" }, ["en", "zh"], "en").pageSize, 20);
  assert.equal(parseMediaSeoAuditFilters({ pageSize: "100", locale: "fr", issue: "invalid" }, ["en", "zh"], "en").locale, "en");

  const switchedLocale = buildMediaSeoAuditHref(filters, { locale: "en" });
  const switchedParams = new URL(switchedLocale, "https://store.example").searchParams;
  assert.equal(switchedParams.get("q"), filters.q);
  assert.equal(switchedParams.get("productId"), "product-1");
  assert.equal(switchedParams.get("source"), "productMetadata");
  assert.equal(switchedParams.get("status"), "needs_attention");
  assert.equal(switchedParams.get("issue"), "missing-webp-variants");
  assert.equal(switchedParams.get("delivery"), "incomplete");
  assert.equal(switchedParams.get("sort"), "largest");
  assert.equal(switchedParams.get("pageSize"), "50");
  assert.equal(switchedParams.get("page"), null, "filter changes must reset page");
  assert.equal(switchedParams.get("open"), null, "filter changes must clear stale expanded item");
  const nextPage = new URL(buildMediaSeoAuditHref(filters, { page: 5 }), "https://store.example").searchParams;
  assert.equal(nextPage.get("page"), "5");
  assert.equal(nextPage.get("q"), filters.q, "pagination must preserve filters");
  assert.equal(nextPage.get("locale"), "zh");

  const defaultFilters = parseMediaSeoAuditFilters({ locale: "zh" }, ["en", "zh"], "en");
  assert.equal(hasActiveMediaSeoAdvancedFilters(defaultFilters), false, "locale alone must not force advanced filters open");
  assert.equal(hasActiveMediaSeoAdvancedFilters({ ...defaultFilters, page: 3 }), false, "page alone must not force advanced filters open");
  assert.equal(hasActiveMediaSeoAdvancedFilters({ ...defaultFilters, open: "image-key" }), false, "expanded card alone must not force advanced filters open");
  for (const active of [
    { q: "coffee" },
    { productId: "product-1" },
    { source: "productImage" as const },
    { status: "poor" as const },
    { issue: "missing-alt" as const },
    { delivery: "missing" as const },
    { sort: "largest" as const },
    { pageSize: 50 as const }
  ]) {
    assert.equal(hasActiveMediaSeoAdvancedFilters({ ...defaultFilters, ...active }), true);
  }
  assert.equal(countActiveMediaSeoAdvancedFilters(filters), 8);

  const statusOn = toggleMediaSeoAuditFilter(defaultFilters, "status", "poor");
  assert.deepEqual(statusOn, { status: "poor", page: 1, open: "" });
  const statusOff = toggleMediaSeoAuditFilter({ ...defaultFilters, status: "poor", page: 4, open: "image-key" }, "status", "poor");
  assert.deepEqual(statusOff, { status: "all", page: 1, open: "" });
  assert.deepEqual(toggleMediaSeoAuditFilter(defaultFilters, "issue", "missing-alt"), { issue: "missing-alt", page: 1, open: "" });
  assert.deepEqual(toggleMediaSeoAuditFilter({ ...defaultFilters, issue: "missing-alt" }, "issue", "missing-alt"), { issue: "all", page: 1, open: "" });
  assert.deepEqual(toggleMediaSeoAuditFilter(defaultFilters, "delivery", "optimized"), { delivery: "optimized", page: 1, open: "" });
  assert.deepEqual(toggleMediaSeoAuditFilter({ ...defaultFilters, delivery: "optimized" }, "delivery", "optimized"), { delivery: "all", page: 1, open: "" });

  const resultsHref = buildMediaSeoAuditResultsHref(filters, toggleMediaSeoAuditFilter(filters, "issue", "missing-alt"));
  const resultsUrl = new URL(resultsHref, "https://store.example");
  assert.equal(resultsUrl.hash, "#media-seo-results");
  assert.equal(resultsUrl.searchParams.get("q"), filters.q);
  assert.equal(resultsUrl.searchParams.get("productId"), "product-1");
  assert.equal(resultsUrl.searchParams.get("source"), "productMetadata");
  assert.equal(resultsUrl.searchParams.get("locale"), "zh");
  assert.equal(resultsUrl.searchParams.get("sort"), "largest");
  assert.equal(resultsUrl.searchParams.get("pageSize"), "50");
  assert.equal(resultsUrl.searchParams.get("issue"), "missing-alt");
  assert.equal(resultsUrl.searchParams.get("page"), null);
  assert.equal(resultsUrl.searchParams.get("open"), null);

  assert.equal(safeMediaSeoAuditReturnTo("/admin/media/seo-audit?locale=zh&page=2"), "/admin/media/seo-audit?locale=zh&page=2");
  assert.equal(safeMediaSeoAuditReturnTo("/admin/media/seo-audit-extra?locale=zh"), "");
  assert.equal(safeMediaSeoAuditReturnTo("https://evil.example/admin/media/seo-audit"), "");
  assert.equal(safeMediaSeoAuditReturnTo("//evil.example/admin/media/seo-audit"), "");
  assert.equal(safeMediaSeoAuditReturnTo("javascript:alert(1)"), "");

  assert.equal(new Set(mediaSeoIssueOptions).size, 12);
  const pageSource = await readFile(new URL("../src/app/admin/media/seo-audit/page.tsx", import.meta.url), "utf8");
  const auditSource = await readFile(new URL("../src/lib/admin/media-seo-audit.ts", import.meta.url), "utf8");
  const actionSource = await readFile(new URL("../src/lib/admin/media-actions.ts", import.meta.url), "utf8");
  const editorSource = await readFile(new URL("../src/components/admin/localized-media-seo-editor.tsx", import.meta.url), "utf8");
  const detailSource = await readFile(new URL("../src/app/admin/media/[kind]/[id]/page.tsx", import.meta.url), "utf8");
  assert.match(pageSource, /title="图片 SEO 检查与修复"/);
  assert.match(pageSource, /图片交付与优化统计/);
  assert.match(pageSource, /需关注/);
  assert.ok(pageSource.indexOf("核心统计") < pageSource.indexOf("图片交付与优化统计"));
  assert.ok(pageSource.indexOf("图片交付与优化统计") < pageSource.indexOf("主要问题"));
  assert.ok(pageSource.indexOf("主要问题") < pageSource.indexOf("高级筛选"));
  assert.ok(pageSource.indexOf("高级筛选") < pageSource.indexOf('id="media-seo-results"'));
  assert.match(pageSource, /<section aria-labelledby="media-seo-delivery-stats">/);
  assert.doesNotMatch(pageSource, /<summary[^>]*>图片交付与优化统计<\/summary>/);
  assert.match(pageSource, /<details open=\{hasAdvancedFilters\}/);
  assert.match(pageSource, /已启用 \{advancedFilterCount\} 项条件/);
  assert.match(pageSource, /action="\/admin\/media\/seo-audit#media-seo-results"/);
  assert.match(pageSource, /id="media-seo-results"/);
  assert.match(pageSource, /scroll-mt-28/);
  assert.match(pageSource, /buildMediaSeoAuditResultsHref/);
  assert.match(pageSource, /aria-current=\{active \? "page" : undefined\}/);
  assert.match(pageSource, /disabled=\{data\.summary\.statusCounts\.poor === 0/);
  assert.match(pageSource, /label="图片总数"[\s\S]*href=\{buildMediaSeoAuditResultsHref/);
  assert.doesNotMatch(pageSource, /label="平均分"[^>]*href=/);
  assert.match(pageSource, /label="全部 WebP"[^>]*description=/);
  assert.doesNotMatch(pageSource, /label="全部 WebP"[^>]*href=/);
  assert.doesNotMatch(pageSource, /label="平均 Variant 数"[^>]*href=/);
  assert.deepEqual(quickIssuesFromSource(pageSource), ["missing-alt", "missing-title", "missing-description", "bad-file-name", "large-file"]);
  assert.match(pageSource, /mediaSeoIssueOptions\.map/);
  assert.doesNotMatch(pageSource, /MediaSeoQuickEditCard/);
  assert.doesNotMatch(pageSource, /每页 100 条/);
  assert.match(pageSource, /disabled>上一页/);
  assert.match(pageSource, /disabled>下一页/);
  assert.match(auditSource, /groupMediaSeoUsageDrafts/);
  assert.match(auditSource, /Core statistics follow search\/product\/source\/locale context/);
  assert.match(actionSource, /\["library", "productImage", "productMetadata"\]/);
  assert.match(actionSource, /entityType: "product_media"/);
  assert.match(actionSource, /action: "update_localized_media_seo"/);
  assert.match(editorSource, /router\.refresh\(\)/);
  assert.match(editorSource, /refreshAuditAfterSave\(\)/);
  assert.match(editorSource, /applyAiAndSave[\s\S]*saveEntries/);
  assert.match(detailSource, /safeMediaSeoAuditReturnTo/);
  assert.match(detailSource, /返回图片 SEO 检查/);

  console.log("Admin media SEO audit tests passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
