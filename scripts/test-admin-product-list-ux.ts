import assert from "node:assert/strict";
import {
  adminProductsHref,
  buildAdminProductInventorySummary,
  buildAdminProductLanguageSummary,
  groupAdminProductList,
  normalizeAdminProductListSort,
  resolveAdminLocalizedSlug,
  resolveAdminLocalizedTitle,
  safeAdminProductsReturnTo,
  sortAdminProductList,
  withAdminProductsFeedback
} from "../src/lib/admin/admin-product-list";
import { productListFilterHref } from "../src/lib/admin/product-list-filters";

const translations = [
  { locale: "en", name: "English title", slug: "english-title" },
  { locale: "zh", name: "中文标题", slug: "zhong-wen-biao-ti" }
];
assert.equal(resolveAdminLocalizedTitle(translations, "zh", "fallback"), "中文标题");
assert.equal(resolveAdminLocalizedTitle(translations, "es", "fallback"), "English title");
assert.equal(resolveAdminLocalizedTitle([{ locale: "fr", name: "Titre" }], "es", "fallback"), "Titre");
assert.equal(resolveAdminLocalizedTitle([], "en", "fallback"), "fallback");
assert.equal(resolveAdminLocalizedSlug(translations, "zh", "legacy"), "zhong-wen-biao-ti");

assert.equal(normalizeAdminProductListSort("price_desc"), "price_desc");
assert.equal(normalizeAdminProductListSort("invalid"), "featured");

const date = (value: string) => new Date(value);
const base = {
  displayTitle: "Product",
  basePriceCents: BigInt(100),
  stockQuantity: 10,
  trackInventory: true,
  isPinned: false,
  pinnedSort: null,
  pinnedAt: null,
  updatedAt: date("2026-07-01T00:00:00Z"),
  createdAt: date("2026-06-01T00:00:00Z")
};
const products = [
  { ...base, id: "normal", updatedAt: date("2026-07-20T00:00:00Z") },
  { ...base, id: "pinned-late", isPinned: true, pinnedSort: 2, pinnedAt: date("2026-07-20T00:00:00Z") },
  { ...base, id: "pinned-first", isPinned: true, pinnedSort: 1, pinnedAt: date("2026-07-01T00:00:00Z") },
  { ...base, id: "pinned-tie-newer", isPinned: true, pinnedSort: 2, pinnedAt: date("2026-07-21T00:00:00Z") },
  { ...base, id: "pinned-null", isPinned: true, pinnedSort: null, pinnedAt: date("2026-07-21T00:00:00Z") }
];
assert.deepEqual(
  sortAdminProductList(products, "featured").map((item) => item.id),
  ["pinned-first", "pinned-tie-newer", "pinned-late", "pinned-null", "normal"]
);
assert.deepEqual(groupAdminProductList(products, "featured").map((group) => [group.key, group.items.length]), [
  ["pinned", 4],
  ["other", 1]
]);

const prices = [
  { ...base, id: "expensive", basePriceCents: BigInt("9007199254740993") },
  { ...base, id: "cheap", basePriceCents: BigInt(1) }
];
assert.deepEqual(sortAdminProductList(prices, "price_asc").map((item) => item.id), ["cheap", "expensive"]);
assert.deepEqual(sortAdminProductList(prices, "price_desc").map((item) => item.id), ["expensive", "cheap"]);

const stock = [
  { ...base, id: "untracked", trackInventory: false, stockQuantity: 0 },
  { ...base, id: "five", stockQuantity: 5 },
  { ...base, id: "zero", stockQuantity: 0 }
];
assert.deepEqual(sortAdminProductList(stock, "stock_asc").map((item) => item.id), ["zero", "five", "untracked"]);

const languageSummary = buildAdminProductLanguageSummary([
  { locale: "en", name: "Name", slug: "name", description: "Description", seoTitle: "SEO", metaDescription: "Meta" },
  { locale: "zh", name: "名称", slug: "ming-cheng", description: "", seoTitle: "SEO", metaDescription: "Meta" },
  { locale: "es", name: "Ignored", slug: "ignored", description: "Description", seoTitle: "SEO", metaDescription: "Meta" }
], ["en", "zh"]);
assert.deepEqual(languageSummary, { completed: 1, total: 2 });

assert.equal(buildAdminProductInventorySummary({ type: "DIGITAL", stockQuantity: 0, trackInventory: false, allowBackorder: false, lowStockThreshold: 5 }).label, "无需库存");
assert.equal(buildAdminProductInventorySummary({ type: "SERVICE", stockQuantity: 0, trackInventory: false, allowBackorder: false, lowStockThreshold: 5 }).label, "服务产品");
assert.equal(buildAdminProductInventorySummary({ type: "PHYSICAL", stockQuantity: 0, trackInventory: true, allowBackorder: true, lowStockThreshold: 5 }).label, "缺货 · 允许继续下单");

const href = adminProductsHref({ q: "milk", status: "ACTIVE", sort: "updated_desc" });
assert.equal(href, "/admin/products?q=milk&status=ACTIVE&sort=updated_desc");
assert.equal(
  productListFilterHref(
    { type: "issue", value: "seo" },
    { q: "milk", status: "ACTIVE", category: "digital", type: "DIGITAL", stock: "untracked", sort: "price_desc" }
  ),
  "/admin/products?q=milk&status=ACTIVE&category=digital&type=DIGITAL&stock=untracked&sort=price_desc&issue=seo"
);
assert.equal(safeAdminProductsReturnTo(href), href);
assert.equal(safeAdminProductsReturnTo("https://evil.example/admin/products"), "/admin/products");
assert.equal(safeAdminProductsReturnTo("//evil.example/admin/products"), "/admin/products");
assert.equal(safeAdminProductsReturnTo("/admin/products/deleted"), "/admin/products");
assert.equal(
  safeAdminProductsReturnTo("/admin/products?status=ACTIVE&saved=old"),
  "/admin/products?status=ACTIVE"
);
assert.equal(
  withAdminProductsFeedback(href, "saved", "product_pinned"),
  "/admin/products?q=milk&status=ACTIVE&sort=updated_desc&saved=product_pinned"
);

console.log("Admin product list UX tests passed.");
