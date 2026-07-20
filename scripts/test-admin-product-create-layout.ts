import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildProductCreateChecklist } from "../src/lib/admin/product-create-readiness";

const validationOptions = {
  requireProductId: false,
  enabledCurrencies: ["USD", "CNY"] as const,
  rates: { USD: 1, CNY: 7.2 },
  validCategoryIds: new Set(["category-1"])
};

function createFormData() {
  const formData = new FormData();
  formData.set("productType", "PHYSICAL");
  formData.set("title", "");
  formData.set("translation_en_slug", "");
  formData.set("priceEntryCurrency", "USD");
  formData.set("priceEntryAmount", "");
  formData.set("stockQuantity", "0");
  formData.set("lowStockThreshold", "5");
  formData.set("categoryId", "");
  formData.set("shortDescription", "");
  return formData;
}

function item(formData: FormData, key: string) {
  const result = buildProductCreateChecklist(formData, {
    ...validationOptions,
    enabledCurrencies: [...validationOptions.enabledCurrencies]
  }).find((entry) => entry.key === key);
  assert.ok(result, `missing checklist item ${key}`);
  return result;
}

const blank = createFormData();
assert.equal(item(blank, "productType").complete, true, "the default product type should be ready");
assert.equal(item(blank, "title").status, "未填写");
assert.equal(item(blank, "translation_en_slug").complete, false);
assert.equal(item(blank, "price").complete, false);
assert.equal(item(blank, "categoryId").status, "可选");
assert.equal(item(blank, "shortDescription").status, "可选");

const valid = createFormData();
valid.set("title", "Business Starter Store");
valid.set("translation_en_slug", "business-starter-store");
valid.set("priceEntryAmount", "199.00");
valid.set("categoryId", "category-1");
valid.set("shortDescription", "A concise storefront description.");
assert.equal(item(valid, "title").complete, true);
assert.equal(item(valid, "translation_en_slug").complete, true);
assert.equal(item(valid, "price").complete, true);
assert.equal(item(valid, "categoryId").status, "已填写");
assert.equal(item(valid, "shortDescription").status, "已填写");

const invalidSlug = createFormData();
invalidSlug.set("translation_en_slug", "Invalid_Slug");
assert.equal(item(invalidSlug, "translation_en_slug").status, "需要检查");
const invalidPrice = createFormData();
invalidPrice.set("priceEntryAmount", "-1");
assert.equal(item(invalidPrice, "price").status, "需要检查");

const createSource = readFileSync("src/components/admin/product-create-form.tsx", "utf8");
const pricingSource = readFileSync("src/components/admin/product-pricing-fields.tsx", "utf8");
const editSource = readFileSync("src/components/admin/product-form.tsx", "utf8");
const pageSource = readFileSync("src/app/admin/products/new/page.tsx", "utf8");

for (const label of ["快速创建草稿", "产品基础信息", "价格设置", "库存设置", "创建前检查"]) {
  assert.match(createSource + pricingSource, new RegExp(label));
}
assert.doesNotMatch(createSource, /库存基础设置/);
assert.doesNotMatch(createSource, /创建后可继续完善/);
assert.doesNotMatch(createSource, /<details/);
assert.match(pricingSource, /<details/);
assert.match(pricingSource, /其他币种特殊价格/);

assert.match(createSource, /xl:grid-cols-12/);
assert.match(createSource, /xl:col-span-8/);
assert.match(createSource, /xl:col-span-4/);
assert.match(createSource, /xl:sticky xl:top-24/);
assert.match(createSource, /lg:col-span-5/);
assert.match(createSource, /lg:col-span-7/);
assert.match(createSource, /lg:col-span-12/);
assert.match(createSource, /name="productType"[^>]*[\s\S]*?lg:col-span-5|lg:col-span-5[\s\S]*?name="productType"/);

assert.match(createSource, /normalizeProductLocalizedSlug\(title\)/);
assert.match(createSource, /title="根据产品标题生成 English Slug"/);
assert.match(createSource, /aria-label="根据产品标题生成 English Slug"/);
assert.match(createSource, /refreshChecklist\(\{ translation_en_slug: nextSlug \}\)/);
assert.equal((createSource.match(/name="translation_en_slug"/g) ?? []).length, 1);
assert.equal((createSource.match(/<form\b/g) ?? []).length, 1);
assert.equal((createSource.match(/<ProductCreateSubmitButton\b/g) ?? []).length, 3);
assert.match(createSource, /form=\{productCreateFormId\}/);
assert.match(createSource, /disabled=\{pending\}/);
assert.match(createSource, /正在创建…/);
assert.match(createSource, /fixed inset-x-0 bottom-0/);
assert.match(createSource, /safe-area-inset-bottom/);
assert.match(createSource, /xl:hidden/);

for (const field of ["title", "categoryId", "shortDescription", "trackInventory", "allowBackorder", "stockQuantity", "lowStockThreshold"]) {
  assert.equal((createSource.match(new RegExp(`name="${field}"`, "g")) ?? []).length, 1, `${field} should be submitted once`);
}
for (const field of ["priceEntryCurrency", "priceEntryAmount", "basePrice"]) {
  assert.equal((pricingSource.match(new RegExp(`name="${field}"`, "g")) ?? []).length, 1, `${field} should be rendered once by pricing fields`);
}
assert.match(pricingSource, /variant = "default"/);
assert.match(createSource, /ProductPricingFields variant="create"/);
assert.match(editSource, /<ProductPricingFields[^>]*embedded/);
assert.doesNotMatch(editSource, /ProductPricingFields[^>]*variant="create"/);
assert.match(pricingSource, /lg:col-span-4/);
assert.match(pricingSource, /lg:col-span-5/);
assert.match(pricingSource, /lg:col-span-3/);
assert.match(pricingSource, /2xl:grid-cols-4/);
assert.match(pricingSource, /name=\{`priceOverride_\$\{code\}`\}/);

assert.match(createSource, /validateProductSaveForm\(new FormData\(event\.currentTarget\), validationOptions\)/);
assert.match(createSource, /firstProductSaveErrorField/);
assert.match(createSource, /setHasUnsavedChanges\(true\)/);
assert.match(createSource, /setHasUnsavedChanges\(false\)/);
assert.match(createSource, /edit\?saved=product_created/);
assert.match(pageSource, /title="新增产品"/);

console.log("Admin product creation workspace checks passed.");
