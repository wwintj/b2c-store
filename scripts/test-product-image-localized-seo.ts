import assert from "node:assert/strict";
import {
  mediaSeoEntryForLocale,
  mediaSeoLocaleStatus,
  mergeMediaLocalizedSeo,
  normalizeMediaLocalizedSeo,
  resolveMediaSeoForLocale,
  validateMediaSeoEntry
} from "../src/lib/media-localized-seo";
import { buildProductSeoAudit } from "../src/lib/admin/product-seo-audit";
import { defaultProductDetailSections } from "../src/lib/product-detail-sections";

const oldMetadata = { imageOptimization: { variants: { card: { url: "/card.webp" } } }, alt: "Legacy ALT" };
assert.deepEqual(normalizeMediaLocalizedSeo(oldMetadata), {}, "legacy metadata must remain readable without localizedSeo");

const english = { alt: "English ALT", title: "English title", caption: "English caption", description: "English description" };
const chinese = { alt: "中文 ALT", title: "中文标题", caption: "中文说明", description: "中文描述" };
let localized = mergeMediaLocalizedSeo({}, "en", english);
localized = mergeMediaLocalizedSeo(localized, "zh", chinese);
assert.deepEqual(mediaSeoEntryForLocale(localized, "en"), english, "saving Chinese must not overwrite English");
assert.deepEqual(mediaSeoEntryForLocale(localized, "zh"), chinese, "saving English must not overwrite Chinese");

localized = mergeMediaLocalizedSeo(localized, "zh", { ...chinese, caption: "更新说明" });
assert.equal(mediaSeoEntryForLocale(localized, "zh").alt, chinese.alt, "saving caption must preserve ALT");
assert.equal(mediaSeoLocaleStatus(localized, "zh"), "complete");
assert.equal(mediaSeoLocaleStatus(localized, "es"), "empty");
const mergedMetadata = { ...oldMetadata, recommendedFileName: "product-image.webp", localizedSeo: localized };
assert.deepEqual(mergedMetadata.imageOptimization, oldMetadata.imageOptimization, "localized save must preserve image optimization metadata");
assert.equal(mediaSeoEntryForLocale(mergedMetadata.localizedSeo, "en").alt, english.alt, "global filename updates must preserve localized SEO");

const currentLocale = resolveMediaSeoForLocale({
  locale: "zh",
  defaultLocale: "en",
  productLocalizedSeo: localized,
  productTitle: "产品标题"
});
assert.equal(currentLocale.alt, chinese.alt, "Chinese page must use Chinese ALT");

const englishLocale = resolveMediaSeoForLocale({ locale: "en", defaultLocale: "en", productLocalizedSeo: localized, productTitle: "Product" });
assert.equal(englishLocale.alt, english.alt, "English page must use English ALT");

const spanishFallback = resolveMediaSeoForLocale({ locale: "es", defaultLocale: "zh", productLocalizedSeo: localized, productTitle: "Producto" });
assert.equal(spanishFallback.alt, chinese.alt, "missing locale must use default locale before English");

const libraryFallback = resolveMediaSeoForLocale({
  locale: "es",
  defaultLocale: "en",
  productLocalizedSeo: { es: { alt: "ALT del producto", title: "", caption: "", description: "" } },
  libraryLocalizedSeo: { es: { alt: "ALT de biblioteca", title: "Título de biblioteca", caption: "Leyenda de biblioteca", description: "Descripción de biblioteca" } },
  productTitle: "Producto"
});
assert.equal(libraryFallback.alt, "ALT del producto", "product override must win per field");
assert.equal(libraryFallback.caption, "Leyenda de biblioteca", "empty product caption must fallback independently to library locale");

const legacyFallback = resolveMediaSeoForLocale({ locale: "ru", defaultLocale: "ru", legacyProduct: { alt: "Legacy ALT" }, productTitle: "Товар" });
assert.equal(legacyFallback.alt, "Legacy ALT", "legacy ProductImage ALT must remain a fallback");

const titleFallback = resolveMediaSeoForLocale({ locale: "ar", defaultLocale: "ar", productTitle: "اسم المنتج" });
assert.equal(titleFallback.alt, "اسم المنتج", "localized product title must be final ALT fallback");
assert.equal(titleFallback.title, "", "non-ALT fields must not fallback to product title");

const invalid = validateMediaSeoEntry({ alt: "x".repeat(1001), title: "", caption: "", description: "" });
assert.equal(invalid.valid, false, "oversized fields must be rejected rather than truncated");
assert.equal(invalid.entry.alt.length, 1001, "validation must not silently truncate user input");

const cleaned = normalizeMediaLocalizedSeo({ en: { ...english, extra: "ignored" }, de: english, unknown: "value" });
assert.deepEqual(Object.keys(cleaned), ["en"], "only supported locales must be retained");

const audit = buildProductSeoAudit({
  productId: "product-1",
  isDeleted: false,
  status: "DRAFT",
  productType: "PHYSICAL",
  title: "Localized image product",
  slug: "localized-image-product",
  categoryId: "category-1",
  shortDescription: "A useful product with localized image metadata.",
  description: "A detailed product description that is long enough for the SEO quality test and explains the product clearly to prospective customers.",
  seoTitle: "Localized image product",
  seoDescription: "A localized image product with accessible multilingual image metadata for international storefront visitors.",
  seoFocusKeyword: "localized image product",
  seoTags: "localized image, product seo",
  basePrice: "10.00",
  currency: "USD",
  enabledCurrencies: ["USD"],
  trackInventory: true,
  stockQuantity: 10,
  allowBackorder: false,
  imageUrl: "/image.jpg",
  images: [{ id: "image-1", url: "/image.jpg", isPrimary: true, localizedSeo: { zh: chinese }, recommendedFileName: "localized-image.jpg" }],
  media: [],
  translations: {},
  detailSections: defaultProductDetailSections,
  enabledLocales: ["zh", "en"],
  defaultLocale: "en",
  cartEnabled: true,
  contactReadiness: { formEnabled: true, hasContactEmail: true, hasPhone: false, hasWhatsapp: false, hasWechat: false, hasAnyContactEntry: true }
});
const auditItems = [...audit.groups.critical, ...audit.groups.recommended, ...audit.groups.info, ...audit.groups.seoOutput];
assert(auditItems.some((item) => item.id === "image-localized-en"), "enabled English must be audited");
assert(auditItems.some((item) => item.id === "image-localized-zh"), "enabled Chinese must be audited");
assert(!auditItems.some((item) => item.id === "image-localized-es"), "disabled Spanish must not produce audit warnings");
assert(auditItems.some((item) => item.id === "image-primary-alt" && item.severity === "critical" && item.status === "fail"), "missing default-locale primary ALT must be critical");
assert(Number.isFinite(audit.score), "SEO audit score must remain finite");

console.log("Product image localized SEO tests passed.");
