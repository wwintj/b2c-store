import assert from "node:assert/strict";
import type { Locale } from "../src/i18n/routing";
import { applyProductAiLocalizationDraft } from "../src/lib/admin/product-ai-draft-apply";
import { normalizeProductLocalizationDraft } from "../src/lib/ai/deepseek-product-localization";
import {
  isProductLocaleIndexable,
  normalizeProductLocalizedSlug,
  productLocalizedSlugError
} from "../src/lib/product-localized-seo";
import { buildMetadataAlternates } from "../src/lib/seo/alternate-languages";

const locales: Locale[] = ["en", "zh", "es", "fr", "ru", "ar"];

assert.equal(normalizeProductLocalizedSlug("Café Consultoría"), "cafe-consultoria");
assert.equal(normalizeProductLocalizedSlug("--Business---Service--"), "business-service");
assert.equal(normalizeProductLocalizedSlug("中文"), "");
assert.equal(productLocalizedSlugError("qing-wo-he-kafei"), "");
assert.equal(productLocalizedSlugError("ugosti-menya-kofe"), "");
assert.equal(productLocalizedSlugError("ishtari-li-qahwa"), "");
assert.match(productLocalizedSlugError("invalid_slug"), /只能使用/);
assert.match(productLocalizedSlugError("a".repeat(192)), /191/);

const draft = normalizeProductLocalizationDraft({
  translations: locales.map((locale) => ({
    locale,
    name: `${locale} product`,
    shortDescription: `${locale} short description`,
    description: `## ${locale} product\n\nUseful product details.`,
    slug: locale === "fr" ? "Café Produit" : `${locale}-product`,
    seoTitle: `${locale} SEO title`,
    metaDescription: `${locale} SEO description for customers`,
    focusKeyword: `${locale} product`,
    seoTags: [`${locale} tag`, "product"]
  })),
  imageAltSuggestions: []
});

assert.equal(draft.translations.length, 6);
assert.equal(draft.translations.find((item) => item.locale === "fr")?.slug, "cafe-produit");
assert.equal(draft.translations.every((item) => Boolean(item.seoTitle && item.metaDescription && item.focusKeyword)), true);

const existing = Object.fromEntries(locales.map((locale) => [locale, {
  name: "Existing name",
  shortDescription: "",
  description: "",
  slug: "existing-slug",
  seoTitle: "",
  metaDescription: "",
  focusKeyword: "",
  seoTags: ""
}])) as Parameters<typeof applyProductAiLocalizationDraft>[0];

const contentOnly = applyProductAiLocalizationDraft(existing, draft, {
  mode: "content", overwriteContent: false, overwriteSeo: false
});
assert.equal(contentOnly.en.name, "Existing name");
assert.equal(contentOnly.en.description.includes("Useful product details"), true);
assert.equal(contentOnly.en.slug, "existing-slug");

const seoOnly = applyProductAiLocalizationDraft(existing, draft, {
  mode: "seo", overwriteContent: false, overwriteSeo: true
});
assert.equal(seoOnly.en.name, "Existing name");
assert.equal(seoOnly.en.slug, "en-product");
assert.equal(seoOnly.en.seoTags, "en tag, product");

const all = applyProductAiLocalizationDraft(existing, draft, {
  mode: "all", overwriteContent: true, overwriteSeo: true
});
assert.equal(all.en.name, "en product");
assert.equal(all.en.slug, "en-product");
assert.equal(isProductLocaleIndexable({ locale: "en", ...all.en }), true);
assert.equal(isProductLocaleIndexable({ locale: "en", ...all.en, metaDescription: "" }), false);

const alternates = buildMetadataAlternates(
  "/products/legacy",
  "zh",
  "https://example.com",
  { en: "/products/en-product", zh: "/products/zh-product" },
  { defaultLocale: "zh", enabledLocales: locales },
  { zh: "zh-CN" }
);
assert.equal(alternates.canonical, "https://example.com/products/zh-product");
assert.equal(alternates.languages?.["zh-CN"], "https://example.com/products/zh-product");
assert.equal(alternates.languages?.en, "https://example.com/en/products/en-product");

const fallbackCanonical = buildMetadataAlternates(
  "/products/legacy",
  "fr",
  "https://example.com",
  { en: "/products/en-product" },
  { defaultLocale: "fr", enabledLocales: locales },
  { zh: "zh-CN" }
);
assert.equal(fallbackCanonical.canonical, "https://example.com/en/products/en-product");

console.log("Product multilingual SEO tests passed.");
