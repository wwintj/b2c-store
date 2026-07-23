import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  faqCategoryLocalesFromTranslations,
  faqItemLocalesFromTranslations,
  getFaqTranslationCompleteness,
  resolveFaqCategoryLocale,
  resolveFaqItemLocale
} from "../src/lib/faq-localization";
import { buildFaqPageJsonLd } from "../src/lib/seo/json-ld";
import {
  normalizeFaqAiDraft,
  normalizeFaqCategoryAiDraft
} from "../src/lib/ai/deepseek-faq-localization";
import {
  defaultSeoSettings,
  mergeFaqSeoSettings,
  normalizeSeoSettings,
  resolveFaqSeo
} from "../src/lib/seo/seo-settings";

async function run() {
  const partialCurrent = {
    question: "旧问题",
    answer: "旧答案",
    translations: [
      { locale: "zh", question: "只有中文问题", answer: "" },
      { locale: "en", question: "English question", answer: "English answer" }
    ]
  };
  assert.deepEqual(resolveFaqItemLocale(partialCurrent, "zh"), {
    question: "English question",
    answer: "English answer",
    resolvedLocale: "en"
  }, "question and answer must fall back as one language pair");
  assert.deepEqual(resolveFaqItemLocale({
    ...partialCurrent,
    translations: [{ locale: "en", question: "Only question", answer: "" }]
  }, "fr"), {
    question: "旧问题",
    answer: "旧答案",
    resolvedLocale: "legacy"
  });
  assert.deepEqual(resolveFaqItemLocale({ question: "Only legacy question", answer: "" }, "zh"), {
    question: "",
    answer: "",
    resolvedLocale: null
  });

  const storedItemLocales = faqItemLocalesFromTranslations([
    { locale: "en", question: "Saved", answer: "Saved answer" }
  ]);
  assert.equal(storedItemLocales.zh.question, "", "admin inputs must not receive fallback text");
  assert.equal(storedItemLocales.en.question, "Saved");
  const storedCategoryLocales = faqCategoryLocalesFromTranslations([
    { locale: "en", name: "Shipping", description: "Delivery questions" }
  ]);
  assert.equal(storedCategoryLocales.zh.name, "");
  assert.equal(resolveFaqCategoryLocale({
    name: "旧分类",
    translations: [{ locale: "en", name: "Shipping", description: "Delivery questions" }]
  }, "es").name, "Shipping");

  assert.deepEqual(getFaqTranslationCompleteness({
    question: "Legacy",
    answer: "Legacy answer",
    translations: []
  }), { status: "legacy", completeCount: 0 });
  assert.deepEqual(getFaqTranslationCompleteness({
    question: "Legacy",
    answer: "Legacy answer",
    translations: [{ locale: "zh", question: "问题", answer: "答案" }]
  }), { status: "partial", completeCount: 1 });

  const legacySeo = normalizeSeoSettings({
    enabled: true,
    sitemap: { enabled: true, includeHome: true }
  } as never);
  assert.equal(legacySeo.sitemap.includeFaq, true, "old SEO JSON must default includeFaq to true");
  assert.equal(legacySeo.faq.locales.zh.title, "", "old SEO JSON must receive empty FAQ locale defaults");
  const faqLocales = structuredClone(defaultSeoSettings.faq.locales);
  faqLocales.zh.title = "常见问题 SEO";
  const mergedSeo = mergeFaqSeoSettings(defaultSeoSettings, faqLocales);
  assert.equal(mergedSeo.faq.locales.zh.title, "常见问题 SEO");
  assert.deepEqual(mergedSeo.home, defaultSeoSettings.home, "saving FAQ SEO must preserve homepage SEO");
  assert.deepEqual(mergedSeo.sitemap, defaultSeoSettings.sitemap, "saving FAQ SEO must preserve sitemap");
  assert.equal(resolveFaqSeo(mergedSeo, "fr", {
    title: "Questions fréquentes",
    description: "Description française"
  }).title, "Questions fréquentes");

  const jsonLd = buildFaqPageJsonLd([
    { question: " Question ", answer: "Line one\nLine two" },
    { question: "", answer: "Hidden" }
  ]) as { mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }> };
  assert.equal(jsonLd.mainEntity.length, 1);
  assert.equal(jsonLd.mainEntity[0].name, "Question");
  assert.equal(jsonLd.mainEntity[0].acceptedAnswer.text, "Line one Line two");

  const allFaqDraft = normalizeFaqAiDraft({
    locales: Object.fromEntries(["zh", "en", "es", "fr", "ru", "ar"].map((locale) => [
      locale,
      { question: `${locale} question`, answer: `${locale} answer` }
    ]))
  }, "all_locales");
  assert.equal(Object.keys(allFaqDraft.locales).length, 6);
  assert.throws(() => normalizeFaqAiDraft({
    locales: { zh: { question: "问题", answer: "答案" } }
  }, "all_locales"), /缺少/);
  assert.throws(() => normalizeFaqAiDraft({
    locale: "zh",
    question: "<strong>问题</strong>",
    answer: "答案",
    changed: true,
    changeSummary: ["优化表达"]
  }, "optimize_current", "zh", { question: "问题", answer: "答案" }), /HTML/);
  assert.equal(normalizeFaqCategoryAiDraft({
    locale: "fr",
    name: "Livraison",
    description: "Questions de livraison",
    changed: true,
    changeSummary: ["Expression plus naturelle"]
  }, "optimize_current", "fr", {
    name: "Livraison FAQ",
    description: "Questions livraison"
  }).locales.fr?.name, "Livraison");

  const [
    schema,
    migration,
    faqActions,
    faqAiActions,
    faqAiProvider,
    faqForm,
    categoryManager,
    itemsManager,
    faqContent,
    faqBrowser,
    localizedPage,
    sitemap,
    seoActions,
    seoSections,
    faqListPage,
    categoryPage,
    auditLabels
  ] = await Promise.all([
    readFile("prisma/schema.prisma", "utf8"),
    readFile("prisma/migrations/20260724100000_add_faq_translations/migration.sql", "utf8"),
    readFile("src/lib/admin/faq-actions.ts", "utf8"),
    readFile("src/lib/admin/faq-ai-actions.ts", "utf8"),
    readFile("src/lib/ai/deepseek-faq-localization.ts", "utf8"),
    readFile("src/components/admin/faq-item-form.tsx", "utf8"),
    readFile("src/components/admin/faq-category-manager.tsx", "utf8"),
    readFile("src/components/admin/faq-items-manager.tsx", "utf8"),
    readFile("src/components/storefront/faq-content.tsx", "utf8"),
    readFile("src/components/storefront/faq-browser.tsx", "utf8"),
    readFile("src/app/[locale]/faq/page.tsx", "utf8"),
    readFile("src/app/sitemap.ts", "utf8"),
    readFile("src/lib/seo/seo-settings-actions.ts", "utf8"),
    readFile("src/components/admin/seo-settings-sections.tsx", "utf8"),
    readFile("src/app/admin/faqs/page.tsx", "utf8"),
    readFile("src/app/admin/faqs/categories/page.tsx", "utf8"),
    readFile("src/lib/admin/audit-log-labels.ts", "utf8")
  ]);

  for (const model of ["FaqCategoryTranslation", "FaqItemTranslation"]) {
    assert.ok(schema.includes(`model ${model}`), `schema must include ${model}`);
  }
  assert.ok(schema.includes("translations FaqCategoryTranslation[]"));
  assert.ok(schema.includes("translations FaqItemTranslation[]"));
  assert.ok(schema.includes("onDelete: SetNull"), "category deletion must keep FAQ items");
  assert.ok(migration.includes("DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"));
  assert.ok(migration.includes("`question` VARCHAR(300) NOT NULL"));
  assert.ok(migration.includes("ON DELETE CASCADE ON UPDATE CASCADE"));
  assert.equal(/\b(?:UPDATE|INSERT INTO|DELETE FROM)\s+`?faq_(?:categories|items)`?/i.test(migration), false, "migration must not backfill or modify legacy FAQ rows");

  assert.ok(faqActions.includes("prisma.$transaction"));
  assert.ok(faqActions.includes("faqItemTranslation.upsert"));
  assert.ok(faqActions.includes("faqCategoryTranslation.upsert"));
  assert.ok(faqActions.includes("单次最多操作 100 条 FAQ"));
  assert.equal(faqActions.includes("redirect("), false, "new FAQ actions should return structured results");
  assert.ok(faqActions.includes("await requireSuperAdmin"));
  assert.equal(/prisma\.faq(?:Item|Category)\.(?:create|update|upsert)/.test(faqAiActions), false, "AI actions must not write FAQ data");
  assert.ok(faqAiActions.includes("getAiLocalizationSettingsStrict"));
  assert.ok(faqAiActions.includes("createProductLocalizationTrace"));
  assert.ok(faqAiProvider.includes("事实依据不足，请先填写源答案或补充要求。"));
  assert.ok(faqAiProvider.includes("Return strict JSON only"));
  assert.equal(faqAiProvider.includes("dangerouslySetInnerHTML"), false);

  for (const source of [faqForm, categoryManager, itemsManager]) {
    assert.equal(source.includes("window.confirm"), false, "FAQ admin must use custom confirmation dialogs");
    assert.ok(source.includes("AdminToast"));
  }
  assert.ok(faqForm.includes('dir={activeLocale === "ar" ? "rtl" : "ltr"}'));
  assert.ok(faqForm.includes("useAdminUnsavedChanges"));
  assert.ok(faqForm.includes("maxLength={faqFieldLimits.question}"));
  assert.ok(faqForm.includes("maxLength={faqFieldLimits.answer}"));
  assert.ok(itemsManager.includes("全选当前页 FAQ"));
  assert.ok(itemsManager.includes("bulkUpdateFaqItems"));
  assert.ok(categoryManager.includes("分类将删除") || categoryManager.includes("FAQ 会保留并变为未分类"));

  assert.ok(faqContent.includes("<JsonLd"));
  assert.equal(faqContent.includes("dangerouslySetInnerHTML"), false);
  assert.ok(faqBrowser.includes("useDeferredValue"));
  assert.ok(faqBrowser.includes("<details"));
  assert.ok(faqBrowser.includes("whitespace-pre-wrap"));
  assert.equal(faqBrowser.includes("bg-gradient"), false);
  assert.equal(faqBrowser.includes("bg-black"), false);
  assert.ok(localizedPage.includes("buildFaqPageMetadata"));
  assert.ok(sitemap.includes("settings.sitemap.includeFaq"));
  assert.ok(seoActions.includes("mergeFaqSeoSettings(current, locales)"));
  assert.ok(seoActions.includes('includeFaq: checkbox(formData, "includeFaq")'));
  assert.ok(seoSections.includes('id="faq-seo"'));
  assert.ok(seoSections.includes('name="includeFaq"'));
  assert.ok(faqListPage.includes("requireSuperAdmin"));
  assert.ok(categoryPage.includes("requireSuperAdmin"));
  for (const label of [
    "create_faq",
    "bulk_publish_faq",
    "generate_faq_localization_draft",
    "update_faq_seo_settings"
  ]) {
    assert.ok(auditLabels.includes(label), `audit labels must include ${label}`);
  }

  for (const locale of ["zh", "en", "es", "fr", "ru", "ar"]) {
    assert.ok(faqContent.includes(`${locale}: {`), `FAQ storefront copy must include ${locale}`);
  }

  console.log("FAQ Management v2 checks passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
