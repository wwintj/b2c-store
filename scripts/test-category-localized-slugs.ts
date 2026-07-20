import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  categoryLocalizedPath,
  categoryLocalizedSlugError,
  normalizeCategoryLocalizedSlug,
  resolveCategoryCanonicalSlug,
  uniqueCategoryIdForSlugMatches
} from "../src/lib/category-localized-slug";
import {
  categoryLegacySlug,
  categorySlugConflictCode,
  categorySlugConflictFeedback,
  categorySlugRedirectPlan
} from "../src/lib/admin/category-slug-save";

assert.equal(normalizeCategoryLocalizedSlug(" Produits Physiques "), "produits-physiques");
assert.equal(normalizeCategoryLocalizedSlug("Café & Tools"), "cafe-tools");
assert.equal(categoryLocalizedSlugError(""), "请填写当前语言的分类 URL Slug。");
assert.match(categoryLocalizedSlugError("Bad_Slug"), /小写英文字母/);
assert.equal(categoryLocalizedPath("physical-products"), "/products/category/physical-products");
assert.equal(categoryLegacySlug([{ locale: "zh", slug: "chan-pin" }, { locale: "en", slug: "products" }]), "products");
assert.deepEqual(categorySlugRedirectPlan("old-products", "new-products"), {
  reusedSlugToDelete: "new-products",
  oldSlugToCreate: "old-products"
});
assert.deepEqual(categorySlugRedirectPlan("products", "products"), {
  reusedSlugToDelete: "products",
  oldSlugToCreate: null
});
assert.match(categorySlugConflictFeedback([{ category: "translation_current", locale: "fr", source: "category_translations" }]), /法语 Slug 已被其他分类使用/);
assert.match(categorySlugConflictFeedback([{ category: "redirect_history", locale: "es", source: "category_slug_redirects" }]), /西班牙语 Slug 已被其他分类的历史链接占用/);
assert.equal(categorySlugConflictCode([{ category: "redirect_history", locale: "es", source: "category_slug_redirects" }]), "category_slug_es_history");

const translations = [
  { locale: "en", slug: "physical-products" },
  { locale: "fr", slug: "produits-physiques" }
];
assert.equal(resolveCategoryCanonicalSlug(translations, "fr", "physical-products"), "produits-physiques");
assert.equal(resolveCategoryCanonicalSlug(translations, "zh", "physical-products"), "physical-products");
assert.equal(uniqueCategoryIdForSlugMatches(["category-a"]), "category-a");
assert.equal(uniqueCategoryIdForSlugMatches(["category-a", "category-b"]), null, "ambiguous other-locale slugs must not resolve");

const migration = readFileSync("prisma/migrations/20260721100000_add_category_localized_slugs/migration.sql", "utf8");
const nullableAt = migration.indexOf("ADD COLUMN `slug` VARCHAR(191) NULL");
const backfillAt = migration.indexOf("UPDATE `category_translations`");
const requiredAt = migration.indexOf("MODIFY COLUMN `slug` VARCHAR(191) NOT NULL");
const uniqueAt = migration.indexOf("category_translations_locale_slug_key");
const redirectsAt = migration.indexOf("CREATE TABLE `category_slug_redirects`");
assert.ok(nullableAt >= 0 && nullableAt < backfillAt && backfillAt < requiredAt && requiredAt < uniqueAt && uniqueAt < redirectsAt);
assert.match(migration, /`translation`\.`categoryId`/);
assert.match(migration, /ON DELETE CASCADE ON UPDATE CASCADE/);
assert.doesNotMatch(migration, /DROP (?:COLUMN|TABLE)/i);

const catalog = readFileSync("src/lib/catalog.ts", "utf8");
const localizedRoute = readFileSync("src/app/[locale]/products/category/[slug]/page.tsx", "utf8");
const aiSource = readFileSync("src/lib/ai/deepseek-category-localization.ts", "utf8");
const aiPanel = readFileSync("src/components/admin/category-ai-localization-panel.tsx", "utf8");
assert.match(catalog, /export async function resolveActiveCategoryBySlug/);
assert.match(catalog, /categorySlugRedirect\.findFirst/);
assert.match(catalog, /take: 2/);
assert.match(catalog, /uniqueCategoryIdForSlugMatches/);
assert.match(localizedRoute, /permanentRedirect/);
assert.match(localizedRoute, /localizedPaths: resolution\.localizedPaths/);
assert.doesNotMatch(aiSource, /CategoryLocalizationDraft = \{\s*slug:/);
assert.match(aiSource, /\{ "locale": "fr", "name": "", "slug": "", "description": "" \}/);
assert.match(aiSource, /Every locale must include its own slug/);
assert.match(aiPanel, /item\.slug/);
assert.match(aiPanel, /允许覆盖已有 Slug/);

console.log("Category localized slug, redirect, migration, and route checks passed.");
