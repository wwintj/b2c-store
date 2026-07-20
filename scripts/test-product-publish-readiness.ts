import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { defaultProductDetailSections } from "../src/lib/product-detail-sections";
import {
  buildProductPublishChecklist,
  type ProductPublishChecklistInput
} from "../src/lib/product-publish-checklist";

function input(overrides: Partial<ProductPublishChecklistInput> = {}): ProductPublishChecklistInput {
  return {
    productId: "product-1",
    isDeleted: false,
    status: "DRAFT",
    productType: "PHYSICAL",
    title: "Ready product",
    slug: "ready-product",
    categoryId: "category-1",
    shortDescription: "A useful product.",
    description: "Product details with shipping and delivery information.",
    seoTitle: "",
    seoDescription: "",
    seoFocusKeyword: "",
    seoTags: "",
    basePrice: "19.99",
    currency: "USD",
    enabledCurrencies: ["USD"],
    trackInventory: true,
    stockQuantity: 10,
    allowBackorder: false,
    imageUrl: "/uploads/product.webp",
    images: [{ id: "image-1", url: "/uploads/product.webp", alt: "Product", isPrimary: true }],
    media: [],
    translations: {
      en: {
        name: "Ready product",
        slug: "ready-product",
        shortDescription: "A useful product.",
        description: "Product details with shipping and delivery information."
      }
    },
    detailSections: {
      ...defaultProductDetailSections,
      specifications: [{ enabled: true, name: "Material", value: "Steel" }]
    },
    enabledLocales: ["en"],
    defaultLocale: "en",
    cartEnabled: true,
    contactReadiness: {
      formEnabled: false,
      hasContactEmail: false,
      hasPhone: false,
      hasWhatsapp: false,
      hasWechat: false,
      hasAnyContactEntry: false
    },
    ...overrides
  };
}

function allItems(value: ProductPublishChecklistInput) {
  return buildProductPublishChecklist(value).groups.flatMap((group) => group.items);
}

const baseline = buildProductPublishChecklist(input());
assert.equal(baseline.summary.blockers, 0, "complete physical product should have no blocker");
assert.equal(baseline.overallStatus, "ready", "SEO omissions must not block readiness");
assert.equal(allItems(input()).some((item) => item.id.startsWith("seo-")), false, "readiness must not duplicate SEO audit rules");

const missingDefaultTitle = buildProductPublishChecklist(input({ title: "", translations: { en: { slug: "ready-product", description: "Details" } } }));
assert.ok(missingDefaultTitle.summary.blockers > 0, "missing default-locale title must block publishing");

const incompleteSecondary = buildProductPublishChecklist(input({
  enabledLocales: ["en", "es"],
  translations: {
    en: { name: "Ready product", slug: "ready-product", description: "Details" },
    es: { name: "", slug: "", description: "" }
  }
}));
assert.equal(incompleteSecondary.summary.blockers, 0, "incomplete non-default locale must not block publishing");
assert.ok(incompleteSecondary.summary.warnings > 0, "incomplete enabled non-default locale should be suggested");

const nonEnglishDefault = buildProductPublishChecklist(input({
  title: "",
  slug: "",
  description: "",
  shortDescription: "",
  defaultLocale: "zh",
  enabledLocales: ["zh", "en"],
  translations: {
    zh: { name: "就绪产品", slug: "jiu-xu-chan-pin", shortDescription: "产品简介", description: "产品详情和发货说明。" },
    en: { name: "", slug: "", description: "" }
  }
}));
assert.equal(nonEnglishDefault.summary.blockers, 0, "configured default locale, not English, should drive hard requirements");
assert.ok(nonEnglishDefault.summary.warnings > 0, "incomplete enabled English should remain a suggestion when it is not default");

const disabledLocaleItems = allItems(input({
  enabledLocales: ["en"],
  translations: { en: { name: "Ready product", slug: "ready-product", description: "Details" }, es: {} }
}));
assert.equal(disabledLocaleItems.some((item) => item.id.startsWith("content-es-")), false, "disabled locale must not be checked");

assert.ok(buildProductPublishChecklist(input({ stockQuantity: -1 })).summary.blockers > 0, "negative stock must block publishing");
assert.ok(buildProductPublishChecklist(input({ isDeleted: true })).summary.blockers > 0, "soft-deleted product must block publishing");
assert.ok(buildProductPublishChecklist(input({ currency: "EUR" })).summary.blockers > 0, "disabled currency must block cart publishing");

const cartDisabledWithContact = buildProductPublishChecklist(input({
  cartEnabled: false,
  basePrice: "",
  contactReadiness: {
    formEnabled: true,
    hasContactEmail: false,
    hasPhone: false,
    hasWhatsapp: false,
    hasWechat: false,
    hasAnyContactEntry: true
  }
}));
assert.equal(cartDisabledWithContact.summary.blockers, 0, "cart-disabled product with inquiry path must not require price");

const serviceWithoutContact = buildProductPublishChecklist(input({
  productType: "SERVICE",
  contactReadiness: {
    formEnabled: false,
    hasContactEmail: false,
    hasPhone: false,
    hasWhatsapp: false,
    hasWechat: false,
    hasAnyContactEntry: false
  },
  detailSections: { ...defaultProductDetailSections, inquiry: { ...defaultProductDetailSections.inquiry, enabled: false } }
}));
assert.ok(serviceWithoutContact.summary.blockers > 0, "service without inquiry or contact path must block publishing");

const digitalItems = allItems(input({ productType: "DIGITAL", media: [{ kind: "attachment", url: "/public/guide.pdf" }] }));
assert.equal(digitalItems.find((item) => item.id === "type-digital-public-attachment")?.status, "skipped", "public attachment must not count as private delivery");
assert.equal(digitalItems.find((item) => item.id === "type-digital-private-delivery")?.status, "skipped", "unavailable private delivery field must be disclosed rather than guessed");

const panelSource = readFileSync("src/components/admin/product-publish-checklist-panel.tsx", "utf8");
assert.match(panelSource, /aria-expanded=\{detailsOpen\}/, "readiness toggle should expose expanded state");
assert.match(panelSource, /aria-controls="product-publish-readiness-details"/, "readiness toggle should identify controlled content");
assert.match(panelSource, /PRODUCT_FORM_VALUES_CHANGED_EVENT/, "AI-applied form changes should refresh readiness");

const editFormSource = readFileSync("src/components/admin/product-form.tsx", "utf8");
assert.match(editFormSource, /onPublishBlocked=\{handlePublishBlocked\}/, "publish guard should expand readiness on blockers");
assert.doesNotMatch(editFormSource, /ProductPublishCheckSummary/, "editor should not navigate away for its primary readiness interaction");

const independentPageSource = readFileSync("src/app/admin/products/[id]/publish-check/page.tsx", "utf8");
assert.match(independentPageSource, /该页面读取最近一次已保存的数据/, "independent page should explain its saved-data scope");

console.log("Product publish readiness checks passed.");
