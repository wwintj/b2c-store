import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import type { MediaItem } from "../src/lib/admin/media-library";
import {
  MEDIA_LIBRARY_PAGE_SIZE,
  buildMediaLibraryHref,
  createMediaLibraryView,
  getMediaCanonicalKey,
  matchesMediaOptimization,
  matchesMediaQuery,
  matchesMediaSource,
  mergeMediaItems,
  parseMediaLibraryFilters,
  safeMediaLibraryReturnTo,
  withMediaLibraryFeedback
} from "../src/lib/admin/media-library-ui";

function mediaItem(id: string, overrides: Partial<MediaItem> = {}): MediaItem {
  const kind = overrides.kind ?? "image";
  const url = overrides.url ?? `/uploads/media/${id}.jpg`;
  return {
    id,
    kind,
    url,
    publicUrl: url,
    fileName: `${id}.jpg`,
    originalFileName: `${id}-original.jpg`,
    displayName: `Media ${id}`,
    recommendedFileName: `${id}-recommended.jpg`,
    alt: `Alt ${id}`,
    title: `Title ${id}`,
    caption: `Caption ${id}`,
    description: `Description ${id}`,
    localizedSeo: {},
    libraryMediaId: "",
    contentType: kind === "image" ? "image/jpeg" : "application/octet-stream",
    size: 100,
    productId: "",
    productTitle: "未关联",
    source: "library",
    createdAt: new Date("2026-07-21T08:00:00Z"),
    imageOptimization: null,
    canonicalKey: getMediaCanonicalKey(url),
    references: [],
    reliableReferences: [],
    sourceFlags: { independentMedia: false, productImage: false, productMetadata: false },
    ...overrides
  };
}

function filters(overrides: Parameters<typeof parseMediaLibraryFilters>[0] = {}) {
  return parseMediaLibraryFilters(overrides);
}

async function run() {
  assert.equal(MEDIA_LIBRARY_PAGE_SIZE, 28);
  assert.equal(filters({ kind: "image" }).kind, "image");
  assert.equal(filters({ kind: "invalid" }).kind, "all");
  assert.equal(filters({ q: `  ${"x".repeat(120)}  ` }).q.length, 100);
  assert.equal(filters({ source: "mixed" }).source, "mixed");
  assert.equal(filters({ source: "invalid" }).source, "all");
  assert.equal(filters({ optimization: "optimized" }).optimization, "optimized");
  assert.equal(filters({ optimization: "invalid" }).optimization, "all");
  assert.equal(filters({ kind: "video", optimization: "optimized" }).optimization, "all");
  assert.equal(filters({ sort: "size_asc" }).sort, "size_asc");
  assert.equal(filters({ sort: "invalid" }).sort, "latest");
  assert.equal(filters({ page: "3" }).page, 3);
  assert.equal(filters({ page: "-1" }).page, 1);
  assert.equal(filters({ page: "1.5" }).page, 1);
  assert.equal(parseMediaLibraryFilters({ productId: "product-1" }, new Set(["product-1"])).productId, "product-1");
  assert.equal(parseMediaLibraryFilters({ productId: "missing" }, new Set(["product-1"])).productId, "");

  const selected = filters({ kind: "image", q: "hero", productId: "product-1", source: "mixed", optimization: "optimized", sort: "oldest", page: "4" });
  const href = buildMediaLibraryHref(selected);
  assert.equal(href, "/admin/media?kind=image&q=hero&productId=product-1&source=mixed&optimization=optimized&sort=oldest&page=4");
  assert.equal(buildMediaLibraryHref(selected, { kind: "video", page: 1 }), "/admin/media?kind=video&q=hero&productId=product-1&source=mixed&sort=oldest");
  assert.equal(buildMediaLibraryHref(selected, { page: 5 }), "/admin/media?kind=image&q=hero&productId=product-1&source=mixed&optimization=optimized&sort=oldest&page=5");
  assert.equal(buildMediaLibraryHref(filters()), "/admin/media");
  assert.equal(safeMediaLibraryReturnTo("https://evil.example/admin/media?page=2"), "/admin/media");
  assert.match(withMediaLibraryFeedback(href, "deleted", "1"), /deleted=1/);

  const independent = mediaItem("independent", {
    references: [{ type: "independent", label: "独立媒体" }],
    sourceFlags: { independentMedia: true, productImage: false, productMetadata: false }
  });
  const product = mediaItem("product", {
    references: [{ type: "product", label: "Product One", productId: "product-1" }],
    sourceFlags: { independentMedia: false, productImage: true, productMetadata: false }
  });
  const mixed = mediaItem("mixed", {
    references: [{ type: "independent", label: "独立媒体" }, { type: "product", label: "Product One", productId: "product-1" }],
    sourceFlags: { independentMedia: true, productImage: true, productMetadata: false }
  });
  const unassociated = mediaItem("unassociated");
  assert.equal(matchesMediaSource(independent, "independent"), true);
  assert.equal(matchesMediaSource(product, "product"), true);
  assert.equal(matchesMediaSource(mixed, "mixed"), true);
  assert.equal(matchesMediaSource(unassociated, "independent"), false);

  const optimized = mediaItem("optimized", { imageOptimization: {} as MediaItem["imageOptimization"] });
  const video = mediaItem("video", { kind: "video" });
  assert.equal(matchesMediaOptimization(optimized, "optimized"), true);
  assert.equal(matchesMediaOptimization(independent, "unoptimized"), true);
  assert.equal(matchesMediaOptimization(video, "optimized"), false);
  assert.equal(matchesMediaOptimization(video, "unoptimized"), false);
  assert.equal(matchesMediaQuery(mediaItem("search", { description: "Hidden needle" }), "needle"), true);
  assert.equal(matchesMediaQuery(mediaItem("search", { originalFileName: "legacy-special.png" }), "SPECIAL"), true);

  const sameUrl = "/uploads/media/shared.jpg";
  const canonical = mergeMediaItems([
    mediaItem("library", {
      url: `${sameUrl}?v=1`,
      canonicalKey: getMediaCanonicalKey(`${sameUrl}?v=1`),
      source: "library",
      libraryMediaId: "library",
      references: [{ type: "independent", label: "独立媒体" }],
      reliableReferences: [{ type: "independent", label: "独立媒体" }],
      sourceFlags: { independentMedia: true, productImage: false, productMetadata: false }
    }),
    mediaItem("product-image", {
      url: sameUrl,
      canonicalKey: getMediaCanonicalKey(sameUrl),
      source: "productImage",
      references: [{ type: "product", label: "Product One", productId: "product-1" }],
      reliableReferences: [{ type: "product", label: "Product One", productId: "product-1" }],
      sourceFlags: { independentMedia: false, productImage: true, productMetadata: false }
    })
  ]);
  assert.equal(canonical.length, 1, "canonical URL duplicates must count as one media item");
  assert.equal(canonical[0].sourceFlags.independentMedia, true);
  assert.equal(canonical[0].sourceFlags.productImage, true);
  assert.equal(canonical[0].productTitle, "独立媒体 + Product One");
  const canonicalView = createMediaLibraryView(canonical, filters());
  assert.deepEqual(canonicalView.counts, { all: 1, image: 1, video: 0, attachment: 0 });
  const typeContext = createMediaLibraryView([independent, video], filters({ kind: "image" }));
  assert.deepEqual(typeContext.counts, { all: 2, image: 1, video: 1, attachment: 0 }, "kind counts must ignore the active kind filter");

  const paginated = Array.from({ length: 29 }, (_, index) => mediaItem(String(index + 1), {
    createdAt: new Date(Date.UTC(2026, 0, index + 1))
  }));
  const firstPage = createMediaLibraryView(paginated, filters({ page: "1" }));
  assert.equal(firstPage.pageItems.length, 28);
  assert.equal(firstPage.totalPages, 2);
  assert.equal(firstPage.pageItems[0].id, "29", "sorting must happen before pagination");
  const secondPage = createMediaLibraryView(paginated, filters({ page: "2" }));
  assert.equal(secondPage.pageItems.length, 1);
  assert.equal(secondPage.pageItems[0].id, "1");
  assert.equal(createMediaLibraryView(paginated, filters({ page: "99" })).page, 2);
  assert.equal(createMediaLibraryView([], filters({ page: "99" })).page, 1);

  const pageSource = await readFile(new URL("../src/app/admin/media/page.tsx", import.meta.url), "utf8");
  const detailSource = await readFile(new URL("../src/app/admin/media/[kind]/[id]/page.tsx", import.meta.url), "utf8");
  const actionsSource = await readFile(new URL("../src/lib/admin/media-actions.ts", import.meta.url), "utf8");
  assert.match(pageSource, /title="媒体文件"/);
  assert.match(pageSource, /媒体来源/);
  assert.match(pageSource, /图片优化状态/);
  assert.match(pageSource, /grid-cols-2[\s\S]*xl:grid-cols-7/);
  assert.match(pageSource, /object-contain/);
  assert.match(pageSource, /md:grid-cols-2 2xl:grid-cols-/);
  assert.doesNotMatch(pageSource, /全部媒体/);
  assert.doesNotMatch(pageSource, /媒體類型/);
  assert.doesNotMatch(pageSource, /<select name="kind"/);
  assert.doesNotMatch(pageSource, /second:/);
  assert.doesNotMatch(pageSource, /查看 \/ 编辑/);
  assert.ok(pageSource.indexOf("媒体类型筛选") < pageSource.indexOf("data-media-filter-form=\"true\""));
  assert.match(pageSource, /clearQueryParams=\{\["deleted", "error"\]\}/);
  assert.match(detailSource, /source\?: string; optimization\?: string; page\?: string/);
  assert.match(detailSource, /returnTo=\{backHref\}/);
  assert.match(actionsSource, /withMediaLibraryFeedback\(returnTo, "deleted", "1"\)/);

  console.log("Admin media workspace tests passed (aggregation-result pagination, not database pagination). ");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
