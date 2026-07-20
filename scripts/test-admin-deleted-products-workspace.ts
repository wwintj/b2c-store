import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  buildDeletedProductsHref,
  deletedProductStatusLabel,
  deletedProductTypeLabel,
  parseDeletedProductFilters,
  safeDeletedProductsReturnTo
} from "../src/lib/admin/deleted-product-ui";
import {
  classifyProductFileGroups,
  collectProductFileGroups,
  deleteSafeProductFiles,
  resolveSafeProductUploadPath
} from "../src/lib/admin/product-file-cleanup";

async function run() {
const parsed = parseDeletedProductFilters({
  q: `  ${"x".repeat(110)}  `,
  status: "ACTIVE",
  type: "DIGITAL",
  sort: "title_asc",
  page: "3"
});
assert.equal(parsed.q.length, 100, "search text must be trimmed and capped at 100 characters");
assert.equal(parsed.status, "ACTIVE");
assert.equal(parsed.type, "DIGITAL");
assert.equal(parsed.sort, "title_asc");
assert.equal(parsed.page, 3);

assert.deepEqual(parseDeletedProductFilters({ status: "INVALID", type: "OTHER", sort: "bad", page: "-1" }), {
  q: "",
  status: undefined,
  type: undefined,
  sort: "deleted_desc",
  page: 1
});
assert.equal(parseDeletedProductFilters({ page: "1.5" }).page, 1, "fractional pages must fall back to page one");
assert.equal(parseDeletedProductFilters({ q: "   " }).q, "", "blank searches must be omitted");

const filteredHref = buildDeletedProductsHref({ q: "coffee", status: "DRAFT", type: "SERVICE", sort: "deleted_asc", page: 2 });
assert.equal(filteredHref, "/admin/products/deleted?q=coffee&status=DRAFT&type=SERVICE&sort=deleted_asc&page=2");
assert.equal(buildDeletedProductsHref({ sort: "deleted_desc", page: 1 }), "/admin/products/deleted");
assert.equal(safeDeletedProductsReturnTo(filteredHref), filteredHref, "pagination feedback must preserve filters");
assert.equal(safeDeletedProductsReturnTo("/admin/products"), "/admin/products/deleted", "return paths must remain scoped to deleted products");
assert.equal(deletedProductStatusLabel("ARCHIVED"), "已封存");
assert.equal(deletedProductTypeLabel("PHYSICAL"), "实体商品");

const analysis = collectProductFileGroups({
  images: [
    {
      id: "local-image",
      url: "/uploads/products/local.webp",
      metadata: {
        imageOptimization: {
          variants: {
            thumbnail: { url: "/uploads/products/variants/local-thumbnail.webp" }
          }
        }
      }
    },
    {
      id: "library-image",
      url: "/uploads/media/shared.webp",
      metadata: { source: "mediaLibrary", libraryMediaId: "media-1" }
    },
    {
      id: "mixed-local-image",
      url: "/uploads/products/mixed.webp",
      metadata: {}
    },
    {
      id: "mixed-library-image",
      url: "/uploads/products/mixed.webp",
      metadata: { source: "mediaLibrary", libraryMediaId: "media-3" }
    }
  ],
  metadata: {
    media: [
      { id: "attachment", url: "/uploads/products/guide.pdf", source: "mediaLibrary", libraryMediaId: "media-2" },
      { id: "video", url: "/uploads/products/demo.mp4" }
    ]
  }
});
assert.equal(analysis.sharedMediaReferences, 3, "media-library links must be counted and protected");
assert(analysis.localCandidateUrls.includes("/uploads/products/local.webp"));
assert(analysis.localCandidateUrls.includes("/uploads/products/variants/local-thumbnail.webp"));
assert(analysis.localCandidateUrls.includes("/uploads/products/demo.mp4"));
assert(!analysis.localCandidateUrls.includes("/uploads/products/guide.pdf"), "media-library files must never become deletion candidates");
assert(!analysis.localCandidateUrls.includes("/uploads/products/mixed.webp"), "one shared-media marker must protect the same URL across all current-product groups");

const classified = classifyProductFileGroups(analysis, new Set(["/uploads/products/demo.mp4"]));
assert(classified.deletableUrls.includes("/uploads/products/local.webp"));
assert(classified.skippedUrls.includes("/uploads/products/demo.mp4"), "referenced files must be skipped");
assert(classified.skippedUrls.includes("/uploads/products/mixed.webp"));

assert(resolveSafeProductUploadPath("/uploads/products/valid.webp", "/tmp/uploads-test"));
assert.equal(resolveSafeProductUploadPath("https://example.com/image.webp", "/tmp/uploads-test"), null);
assert.equal(resolveSafeProductUploadPath("/uploads/media/shared.webp", "/tmp/uploads-test"), null);
assert.equal(resolveSafeProductUploadPath("/uploads/products/%2e%2e/secret", "/tmp/uploads-test"), null);

const tempRoot = await mkdtemp(path.join(os.tmpdir(), "deleted-products-test-"));
try {
  const productsDir = path.join(tempRoot, "uploads", "products");
  await mkdir(productsDir, { recursive: true });
  await writeFile(path.join(productsDir, "delete-me.webp"), "temporary test file");
  await symlink(path.join(tempRoot, "outside.txt"), path.join(productsDir, "unsafe-link.webp"));
  await writeFile(path.join(tempRoot, "outside.txt"), "must survive");

  const cleanup = await deleteSafeProductFiles([
    "/uploads/products/delete-me.webp",
    "/uploads/products/missing.webp",
    "/uploads/products/unsafe-link.webp",
    "/uploads/media/not-allowed.webp",
    `/uploads/products/${"x".repeat(300)}.webp`
  ], tempRoot);
  assert.deepEqual(cleanup.deleted, ["/uploads/products/delete-me.webp"]);
  assert.deepEqual(cleanup.missing, ["/uploads/products/missing.webp"]);
  assert(cleanup.skipped.some((item) => item.url === "/uploads/products/unsafe-link.webp" && item.reason === "not_regular_file"));
  assert(cleanup.skipped.some((item) => item.url === "/uploads/media/not-allowed.webp" && item.reason === "unsafe_path"));
  assert(cleanup.failed.some((item) => item.code === "ENAMETOOLONG"), "one failed file must not undo successful cleanup of another file");
  assert.equal(await readFile(path.join(tempRoot, "outside.txt"), "utf8"), "must survive", "symlink targets outside the product upload root must survive");
} finally {
  await rm(tempRoot, { recursive: true, force: true });
}

const pageSource = await readFile("src/app/admin/products/deleted/page.tsx", "utf8");
assert(pageSource.includes("const PAGE_SIZE = 20"));
assert(pageSource.includes("deletedAt: { not: null }"));
assert(pageSource.includes("skip: (page - 1) * PAGE_SIZE"));
assert(pageSource.includes("take: PAGE_SIZE"));
assert(pageSource.includes("translations: { some:"), "search must include translation names and slugs");
assert(pageSource.includes("category: { is:"), "search must include categories");
assert(pageSource.includes("role: \"super_admin\""), "search must include deleting administrators without loading customers");
assert(pageSource.includes("hidden overflow-hidden rounded-xl border bg-card lg:block"));
assert(pageSource.includes("space-y-3 lg:hidden"));
assert(!pageSource.includes("min-w-[980px]"));
assert(pageSource.includes("产品信息") && pageSource.includes("分类与原状态") && pageSource.includes("删除信息") && pageSource.includes("操作"));
assert(pageSource.includes("产品已恢复为草稿。"));
assert(pageSource.includes("产品已彻底删除。"));

const adminProductListSource = await readFile("src/app/admin/products/page.tsx", "utf8");
const storefrontCatalogSource = await readFile("src/lib/catalog.ts", "utf8");
assert(adminProductListSource.includes("deletedAt: null"), "ordinary admin product lists must continue hiding deleted products");
assert(storefrontCatalogSource.includes("deletedAt: null"), "storefront catalog queries must continue hiding deleted products");

const actionSource = await readFile("src/lib/admin/catalog-actions.ts", "utf8");
const softDeleteStart = actionSource.indexOf("export async function deleteProduct");
const restoreStart = actionSource.indexOf("export async function restoreProduct");
const permanentStart = actionSource.indexOf("export async function permanentlyDeleteProduct");
const softDeleteSource = actionSource.slice(softDeleteStart, restoreStart);
const restoreSource = actionSource.slice(restoreStart, permanentStart);
const permanentSource = actionSource.slice(permanentStart, actionSource.indexOf("export async function toggleProductStatus", permanentStart));
assert(softDeleteSource.includes("prisma.product.update({"), "ordinary product deletion must remain a soft-delete update");
assert(softDeleteSource.includes("deletedAt,"));
assert(softDeleteSource.includes('action: "soft_delete_product"'));
assert(restoreSource.includes("where: { id, deletedAt: { not: null } }"));
assert(restoreSource.includes('status: "DRAFT"'));
assert(restoreSource.includes("isPinned: false"));
assert(restoreSource.includes("pinnedAt: null"));
assert(restoreSource.includes("pinnedSort: null"));
assert(restoreSource.includes('action: "restore_product"'));
assert(restoreSource.includes("originalStatus: product.status"));
assert(restoreSource.includes('"product_restored"'));

assert(permanentSource.includes("requireSuperAdmin(returnTo)"));
assert(permanentSource.includes("confirmationName !== context.identity.name"));
assert(permanentSource.includes("tx.product.deleteMany({ where: { id, deletedAt: { not: null } } })"));
assert(permanentSource.indexOf("tx.product.deleteMany") < permanentSource.indexOf("deleteSafeProductFiles"), "database deletion must commit before physical file cleanup");
assert(permanentSource.includes('action: "permanently_delete_product"'));
assert(permanentSource.includes("historicalOrderItemsPreserved"));
assert(!permanentSource.includes("tx.order.delete"));
assert(!permanentSource.includes("tx.orderItem.delete"));

const serviceSource = await readFile("src/lib/admin/deleted-product-service.ts", "utf8");
for (const field of ["translations", "slugRedirects", "variants", "images", "reviews", "reviewEditRequests", "cartItems", "orderItems", "localFiles", "sharedMediaReferences"]) {
  assert(serviceSource.includes(`${field}:`), `server-generated impact must include ${field}`);
}
assert(serviceSource.includes("findReferencedProductFileUrls"));
assert(serviceSource.includes("getLibraryMediaAssets"));

const impactRouteSource = await readFile("src/app/admin/products/deleted/[id]/impact/route.ts", "utf8");
assert(impactRouteSource.includes('requireSuperAdmin("/admin/products/deleted")'));
assert(impactRouteSource.includes("getPermanentProductDeleteContext(id)"));

const dialogSource = await readFile("src/components/admin/permanent-product-delete-dialog.tsx", "utf8");
assert(dialogSource.includes('role="alertdialog"'));
assert(dialogSource.includes("正在加载删除影响"));
assert(dialogSource.includes("confirmation.trim() === productName"));
assert(dialogSource.includes("useFormStatus"));
assert(!dialogSource.includes("window.confirm"), "permanent deletion must use a formal alert dialog");

const schema = await readFile("prisma/schema.prisma", "utf8");
for (const modelName of ["ProductTranslation", "ProductSlugRedirect", "ProductVariant", "ProductImage", "CartItem", "ProductReview", "ProductReviewEditRequest"]) {
  const modelStart = schema.indexOf(`model ${modelName} {`);
  const modelEnd = schema.indexOf("\n}", modelStart);
  assert(modelStart >= 0 && schema.slice(modelStart, modelEnd).includes("onDelete: Cascade"), `${modelName} must cascade when Product is deleted`);
}
const orderItemStart = schema.indexOf("model OrderItem {");
const orderItemEnd = schema.indexOf("\n}", orderItemStart);
const orderItemModel = schema.slice(orderItemStart, orderItemEnd);
assert(/productId\s+String\?/.test(orderItemModel));
assert(orderItemModel.includes("onDelete: SetNull"), "OrderItem must survive with productId set to null");
for (const snapshotField of ["productName", "productSlug", "productType", "imageUrl", "quantity", "unitPrice", "totalPrice", "currency"]) {
  assert(orderItemModel.includes(snapshotField), `OrderItem snapshot field ${snapshotField} must remain in the schema`);
}

const auditSource = await readFile("src/lib/admin/audit-log.ts", "utf8");
for (const action of ["soft_delete_product", "restore_product", "permanently_delete_product"]) {
  assert(auditSource.includes(`"${action}"`), `${action} must be registered as a high-risk audit action`);
}

console.log("Deleted products workspace and safe deletion tests passed (static relationship validation only; no database integration test was run).");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
