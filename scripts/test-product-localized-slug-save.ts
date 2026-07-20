import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  prismaUniqueTarget,
  productLegacySlug,
  productSlugConflictFeedback,
  productSlugRedirectPlan
} from "../src/lib/admin/product-slug-save";
import { validateProductSaveForm } from "../src/lib/admin/product-save-validation";

assert.equal(productLegacySlug([
  { locale: "zh", slug: "zh-product" },
  { locale: "en", slug: "english-product" }
]), "english-product");

assert.deepEqual(productSlugRedirectPlan("slug-a", "slug-b"), {
  reusedSlugToDelete: "slug-b",
  oldSlugToCreate: "slug-a"
});
assert.deepEqual(productSlugRedirectPlan("slug-b", "slug-a"), {
  reusedSlugToDelete: "slug-a",
  oldSlugToCreate: "slug-b"
});
assert.deepEqual(productSlugRedirectPlan("slug-a", "slug-a"), {
  reusedSlugToDelete: "slug-a",
  oldSlugToCreate: null
});

const feedback = productSlugConflictFeedback([
  { category: "translation_current", locale: "zh", source: "product_translations" },
  { category: "redirect_history", locale: "es", source: "product_slug_redirects" }
]);
assert.equal(feedback.fieldErrors.translation_zh_slug, "此中文 Slug 已被其他产品使用，请更换。");
assert.equal(feedback.fieldErrors.translation_es_slug, "此西班牙语 Slug 已被其他产品的历史 URL 占用，请更换。");
assert.equal(feedback.formError, "产品 Slug 冲突：中文、西班牙语。请修改标红字段。");

const englishFeedback = productSlugConflictFeedback([
  { category: "legacy_current", locale: "en", source: "products" }
]);
assert.deepEqual(englishFeedback.fieldErrors, {
  translation_en_slug: "此 English Slug 已被其他产品使用，请更换。"
});
assert.deepEqual(prismaUniqueTarget({ meta: { target: ["locale", "slug"] } }), ["locale", "slug"]);

const formData = new FormData();
formData.set("title", "English product");
formData.set("translation_en_slug", "english-product");
formData.set("translation_zh_name", "中文产品");
formData.set("translation_zh_slug", "");
formData.set("productType", "PHYSICAL");
formData.set("priceEntryCurrency", "USD");
formData.set("priceEntryAmount", "10.00");
formData.set("stockQuantity", "1");
formData.set("lowStockThreshold", "0");
const validationErrors = validateProductSaveForm(formData, {
  requireProductId: false,
  enabledCurrencies: ["USD"],
  rates: {}
});
assert.match(validationErrors.translation_zh_slug ?? "", /Slug/);

const catalogActions = readFileSync(resolve("src/lib/admin/catalog-actions.ts"), "utf8");
const saveAction = catalogActions.slice(
  catalogActions.indexOf("async function saveProductAfterAuth"),
  catalogActions.indexOf("export async function deleteProduct")
);
assert.equal(saveAction.includes('formData.get("slug")'), false);
assert.equal(saveAction.includes("slug: legacySlug"), true);
assert.equal(saveAction.includes("productSlugRedirect.upsert"), false);
assert.equal(saveAction.includes("productSlugRedirect.create"), true);

const migration = readFileSync(
  resolve("prisma/migrations/20260720220000_repair_product_legacy_slugs/migration.sql"),
  "utf8"
);
assert.match(migration, /english_translation`.`locale` = 'en'/);
assert.match(migration, /SET `product`.`slug` = `english_translation`.`slug`/);
assert.match(migration, /START TRANSACTION;/);
assert.match(migration, /COMMIT;/);

console.log("Product localized slug save tests passed.");
