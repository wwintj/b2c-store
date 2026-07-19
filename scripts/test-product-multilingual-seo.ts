import assert from "node:assert/strict";
import type { Locale } from "../src/i18n/routing";
import {
  applyProductAiLocalizationDraft,
  prepareProductAiLocalizationDraftApplication
} from "../src/lib/admin/product-ai-draft-apply";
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
  mode: "content", overwriteContent: false, overwriteSeo: true
});
assert.equal(contentOnly.en.name, "Existing name");
assert.equal(contentOnly.en.description.includes("Useful product details"), true);
assert.equal(contentOnly.en.slug, "existing-slug");
assert.equal(contentOnly.en.seoTitle, "");

const overwrittenContentOnly = prepareProductAiLocalizationDraftApplication(existing, draft, {
  mode: "content", overwriteContent: true, overwriteSeo: true
});
assert.equal(overwrittenContentOnly.values.en.name, "en product");
assert.equal(overwrittenContentOnly.values.en.slug, "existing-slug");
assert.equal(overwrittenContentOnly.overwritesContent, true);
assert.equal(overwrittenContentOnly.overwritesSeo, false);

const seoOnly = applyProductAiLocalizationDraft(existing, draft, {
  mode: "seo", overwriteContent: true, overwriteSeo: true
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

const independentOverwrite = prepareProductAiLocalizationDraftApplication(existing, draft, {
  mode: "all", overwriteContent: false, overwriteSeo: true
});
assert.equal(independentOverwrite.values.en.name, "Existing name");
assert.equal(independentOverwrite.values.en.slug, "en-product");
assert.equal(independentOverwrite.overwritesContent, false);
assert.equal(independentOverwrite.overwritesSeo, true);
assert.equal(independentOverwrite.overwritesSlug, true);

const emptyAiDraft = {
  ...draft,
  translations: draft.translations.map((translation) => translation.locale === "en" ? {
    ...translation,
    name: "",
    shortDescription: "",
    description: "",
    slug: "",
    seoTitle: "",
    metaDescription: "",
    focusKeyword: "",
    seoTags: []
  } : translation)
};
const emptyAiResult = prepareProductAiLocalizationDraftApplication(existing, emptyAiDraft, {
  mode: "all", overwriteContent: true, overwriteSeo: true
});
assert.deepEqual(emptyAiResult.values.en, existing.en);
assert.equal(emptyAiResult.overwritesContent, true);
assert.equal(emptyAiResult.changed, true);

const onlyEmptyLocale = Object.fromEntries(locales.map((locale) => [locale, {
  ...existing[locale],
  name: locale === "en" ? existing.en.name : draft.translations.find((item) => item.locale === locale)?.name ?? "",
  shortDescription: locale === "en" ? existing.en.shortDescription : draft.translations.find((item) => item.locale === locale)?.shortDescription ?? "",
  description: locale === "en" ? existing.en.description : draft.translations.find((item) => item.locale === locale)?.description ?? "",
  slug: locale === "en" ? existing.en.slug : draft.translations.find((item) => item.locale === locale)?.slug ?? "",
  seoTitle: locale === "en" ? existing.en.seoTitle : draft.translations.find((item) => item.locale === locale)?.seoTitle ?? "",
  metaDescription: locale === "en" ? existing.en.metaDescription : draft.translations.find((item) => item.locale === locale)?.metaDescription ?? "",
  focusKeyword: locale === "en" ? existing.en.focusKeyword : draft.translations.find((item) => item.locale === locale)?.focusKeyword ?? "",
  seoTags: locale === "en" ? existing.en.seoTags : draft.translations.find((item) => item.locale === locale)?.seoTags.join(", ") ?? ""
}])) as Parameters<typeof prepareProductAiLocalizationDraftApplication>[0];
const emptyOnlyResult = prepareProductAiLocalizationDraftApplication(onlyEmptyLocale, emptyAiDraft, {
  mode: "all", overwriteContent: true, overwriteSeo: true
});
assert.equal(emptyOnlyResult.changed, false);
assert.equal(emptyOnlyResult.overwritesContent, false);
assert.equal(emptyOnlyResult.overwritesSeo, false);

const unsafeSlugDraft = {
  ...draft,
  translations: draft.translations.map((translation) => translation.locale === "en"
    ? { ...translation, slug: "中文" }
    : translation)
};
const unsafeSlugResult = prepareProductAiLocalizationDraftApplication(existing, unsafeSlugDraft, {
  mode: "seo", overwriteContent: false, overwriteSeo: true
});
assert.equal(unsafeSlugResult.values.en.slug, "existing-slug");
assert.match(unsafeSlugResult.slugErrors.en ?? "", /Slug/);

const normalizedSlugDraft = {
  ...draft,
  translations: draft.translations.map((translation) => translation.locale === "en"
    ? { ...translation, slug: "Café---Consulting" }
    : translation)
};
const normalizedSlugResult = prepareProductAiLocalizationDraftApplication(existing, normalizedSlugDraft, {
  mode: "seo", overwriteContent: false, overwriteSeo: true
});
assert.equal(normalizedSlugResult.values.en.slug, "cafe-consulting");
assert.equal(normalizedSlugResult.slugErrors.en, undefined);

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
