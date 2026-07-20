import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  adminCategoriesHref,
  buildAdminCategoryListItems,
  filterAdminCategories,
  getCategoryMovePlan,
  normalizeAdminCategoryFilters,
  normalizeCategoryOrder,
  safeAdminCategoriesReturnTo,
  sortAdminCategories,
  type AdminCategorySource
} from "../src/lib/admin/admin-category-list";
import { routing } from "../src/i18n/routing";

const completeSeo = {
  seo: Object.fromEntries(routing.locales.map((locale) => [locale, { title: `${locale} title`, description: `${locale} description` }]))
};
const baseDate = new Date("2026-01-01T00:00:00.000Z");
const categories: AdminCategorySource[] = [
  {
    id: "a", slug: "physical-products", parentId: null, sortOrder: 0, isActive: true,
    metadata: completeSeo, productsCount: 3, createdAt: baseDate, updatedAt: new Date("2026-01-02T00:00:00.000Z"),
    translations: [
      { locale: "en", name: "Physical Products", description: "Products" },
      { locale: "zh", name: "实体产品", description: "" }
    ]
  },
  {
    id: "b", slug: "digital-products", parentId: null, sortOrder: 0, isActive: false,
    metadata: {}, productsCount: 8, createdAt: new Date("2026-01-03T00:00:00.000Z"), updatedAt: new Date("2026-01-05T00:00:00.000Z"),
    translations: [{ locale: "en", name: "Digital Products", description: null }]
  },
  {
    id: "c", slug: "children", parentId: "a", sortOrder: 0, isActive: true,
    metadata: completeSeo, productsCount: 0, createdAt: new Date("2026-01-04T00:00:00.000Z"), updatedAt: new Date("2026-01-04T00:00:00.000Z"),
    translations: [{ locale: "zh", name: "子分类", description: "说明" }, { locale: "en", name: "Children", description: "Description" }]
  }
];

const items = buildAdminCategoryListItems(categories, "zh", ["zh", "en"]);
assert.equal(items.find((item) => item.id === "a")?.name, "实体产品", "default locale should be preferred over fixed English");
assert.equal(items.find((item) => item.id === "a")?.contentComplete, true, "missing descriptions should not block complete names and SEO");
assert.equal(items.find((item) => item.id === "b")?.languageComplete, false);
assert.equal(items.find((item) => item.id === "b")?.seoStatus, "unset");
assert.equal(items.find((item) => item.id === "c")?.parentLabel, "实体产品");

assert.deepEqual(filterAdminCategories(items, normalizeAdminCategoryFilters({ q: "digital" })).map((item) => item.id), ["b"]);
assert.deepEqual(filterAdminCategories(items, normalizeAdminCategoryFilters({ q: "physical-products" })).map((item) => item.id), ["a"]);
assert.deepEqual(filterAdminCategories(items, normalizeAdminCategoryFilters({ status: "disabled" })).map((item) => item.id), ["b"]);
assert.deepEqual(filterAdminCategories(items, normalizeAdminCategoryFilters({ content: "complete" })).map((item) => item.id).sort(), ["a", "c"]);
assert.deepEqual(filterAdminCategories(items, normalizeAdminCategoryFilters({ content: "language-incomplete" })).map((item) => item.id), ["b"]);
assert.deepEqual(filterAdminCategories(items, normalizeAdminCategoryFilters({ content: "seo-incomplete" })).map((item) => item.id), ["b"]);
assert.deepEqual(
  filterAdminCategories(items, normalizeAdminCategoryFilters({ q: "digital", status: "disabled", content: "seo-incomplete" })).map((item) => item.id),
  ["b"],
  "filters should compose"
);

assert.equal(sortAdminCategories(items, "products-desc")[0].id, "b");
assert.equal(sortAdminCategories(items, "updated-desc")[0].id, "b");
const namesAscending = sortAdminCategories(items, "name-asc").map((item) => item.name);
assert.deepEqual(
  namesAscending,
  [...namesAscending].sort((left, right) => left.localeCompare(right, "zh-CN")),
  "name sorting should follow the same localized comparison as the list helper"
);
assert.deepEqual(normalizeCategoryOrder(categories.slice(0, 2)).map((item) => item.sortOrder), [10, 20]);
assert.deepEqual(getCategoryMovePlan(categories, "b", "up"), [{ id: "b", sortOrder: 10 }, { id: "a", sortOrder: 20 }]);
assert.equal(getCategoryMovePlan(categories, "c", "up"), null, "a child must not move into a different parent group");

const filteredHref = adminCategoriesHref({ q: "digital", status: "active", content: "seo-incomplete", sort: "products-desc" });
assert.equal(filteredHref, "/admin/categories?q=digital&status=active&content=seo-incomplete&sort=products-desc");
assert.equal(safeAdminCategoriesReturnTo(filteredHref), filteredHref);
assert.equal(safeAdminCategoriesReturnTo("https://evil.example/admin/categories"), "/admin/categories");
assert.equal(safeAdminCategoriesReturnTo("//evil.example/admin/categories"), "/admin/categories");
assert.equal(safeAdminCategoriesReturnTo("/admin/categories/new"), "/admin/categories");

const pageSource = readFileSync("src/app/admin/categories/page.tsx", "utf8");
const clientSource = readFileSync("src/components/admin/category-admin-client.tsx", "utf8");
assert.match(pageSource, /title="产品分类"/);
assert.doesNotMatch(pageSource, /分類管理|分類列表|產品數/);
for (const label of ["分类总数", "已启用", "内容待完善", "关联产品"]) assert.match(clientSource, new RegExp(label));
assert.doesNotMatch(clientSource, /min-w-\[1320px\]/);
assert.match(clientSource, /min-w-\[900px\]/);
assert.match(clientSource, /md:hidden/);
assert.match(clientSource, /hidden overflow-x-auto.*md:block/);
assert.doesNotMatch(clientSource, /CategoryEditForm|CategoryCreateForm|deleteCategory|删除分类/);
for (const heading of ["排序", "分类信息", "产品", "内容完整度", "状态", "操作"]) assert.match(clientSource, new RegExp(`>${heading}<`));

console.log("Admin category list UX checks passed.");
