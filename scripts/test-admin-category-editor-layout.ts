import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  applyCategoryLocalizationDraft,
  applyCategorySeoDraft,
  categoryEditorPanelClass,
  categorySeoInputName,
  categoryTranslationInputName,
  getCategoryLocaleMissingFields,
  getCategorySeoCompletion,
  getCategoryTranslationCompletion,
  orderCategoryLocales,
  resolveInitialCategoryEditorLocale,
  resolveInitialSeoLocale,
  resolveInitialTranslationLocale
} from "../src/lib/admin/category-editor-state";
import { routing, type Locale } from "../src/i18n/routing";

function emptyCategoryFormValues() {
  return {
    name: "",
    slug: "",
    description: "",
    translations: Object.fromEntries(routing.locales.map((locale) => [locale, { name: "", slug: "", description: "" }])) as Record<Locale, { name: string; slug: string; description: string }>,
    seo: Object.fromEntries(routing.locales.map((locale) => [locale, { title: "", focusKeyword: "", description: "" }])) as Record<Locale, { title: string; focusKeyword: string; description: string }>
  };
}

const values = emptyCategoryFormValues();
values.name = "Physical Products";
values.description = "English description";
values.slug = "physical-products";
values.translations.zh = { name: "实体产品", slug: "shi-ti-chan-pin", description: "中文说明" };
values.translations.fr = { name: "", slug: "", description: "" };
values.translations.es = { name: "Productos", slug: "productos", description: "" };
values.seo.en = { title: "English SEO", focusKeyword: "", description: "English meta" };
values.seo.zh = { title: "中文 SEO", focusKeyword: "产品", description: "中文描述" };

assert.deepEqual(
  orderCategoryLocales("zh", ["en", "zh", "fr"]),
  ["zh", "en", "fr", "es", "ru", "ar"],
  "default locale should lead enabled locales, followed by disabled locales"
);

assert.deepEqual(getCategoryTranslationCompletion(values, ["en", "zh", "fr"]), {
  total: 3,
  completedNames: 2,
  completedSlugs: 2,
  completedDescriptions: 2,
  missingNameLocales: ["fr"],
  missingSlugLocales: ["fr"],
  missingDescriptionLocales: ["fr"]
});
assert.equal(resolveInitialTranslationLocale(values, "zh", ["en", "zh", "fr"]), "fr");
assert.deepEqual(getCategorySeoCompletion(values, ["en", "zh", "fr"]), {
  total: 3,
  completed: 2,
  missingLocales: ["fr"]
});
assert.equal(resolveInitialSeoLocale(values, "zh", ["en", "zh", "fr"]), "fr");
assert.equal(resolveInitialCategoryEditorLocale(values, "zh", ["en", "zh", "fr"]), "fr", "missing names take priority");

const seoIncompleteValues = structuredClone(values);
seoIncompleteValues.translations.fr = { name: "Produits", slug: "produits", description: "Description" };
assert.equal(resolveInitialCategoryEditorLocale(seoIncompleteValues, "zh", ["en", "zh", "fr"]), "fr", "missing SEO is the second priority");
seoIncompleteValues.seo.fr = { title: "SEO français", focusKeyword: "produits", description: "Description SEO" };
assert.equal(resolveInitialCategoryEditorLocale(seoIncompleteValues, "zh", ["en", "zh", "fr"]), "zh", "default locale is used when enabled content is complete");
assert.deepEqual(
  getCategoryLocaleMissingFields(values, "es"),
  ["描述", "SEO Title", "Focus Keyword", "Meta Description"],
  "the active language status should name each missing field"
);
assert.deepEqual(
  getCategoryLocaleMissingFields(seoIncompleteValues, "fr"),
  [],
  "a complete language should not report missing fields"
);

const localizationDraft = {
  translations: [
    { locale: "en" as const, name: "Replacement", slug: "replacement", description: "Replacement description" },
    { locale: "fr" as const, name: "Produits", slug: "produits-francais", description: "Description française" }
  ]
};
const fillOnly = applyCategoryLocalizationDraft(values, localizationDraft, { overwriteExisting: false, overwriteSlug: false });
assert.equal(fillOnly.name, "Physical Products");
assert.equal(fillOnly.translations.fr?.name, "Produits");
assert.equal(fillOnly.translations.fr?.slug, "produits-francais");
const overwrite = applyCategoryLocalizationDraft(values, localizationDraft, { overwriteExisting: true, overwriteSlug: true });
assert.equal(overwrite.name, "Replacement");
assert.equal(overwrite.slug, "replacement");

const seoDraft = {
  en: { title: "Replacement SEO", focusKeyword: "replacement", description: "Replacement meta" },
  fr: { title: "SEO français", focusKeyword: "produits", description: "Description SEO" }
};
assert.equal(applyCategorySeoDraft(values, seoDraft, false).seo.en?.title, "English SEO");
assert.equal(applyCategorySeoDraft(values, seoDraft, false).seo.fr?.title, "SEO français");
assert.equal(applyCategorySeoDraft(values, seoDraft, true).seo.en?.title, "Replacement SEO");

const submittedLocaleFields = [
  "name",
  "description",
  "translation_en_slug",
  ...routing.locales.filter((locale) => locale !== "en").flatMap((locale) => [
    categoryTranslationInputName(locale, "name"),
    categoryTranslationInputName(locale, "slug"),
    categoryTranslationInputName(locale, "description")
  ]),
  ...routing.locales.flatMap((locale) => [
    categorySeoInputName(locale, "title"),
    categorySeoInputName(locale, "focusKeyword"),
    categorySeoInputName(locale, "description")
  ])
];
assert.equal(new Set(submittedLocaleFields).size, submittedLocaleFields.length, "all content and SEO field names must be unique");
assert.deepEqual(submittedLocaleFields.filter((field) => field.startsWith("seo_en_")), ["seo_en_title", "seo_en_focusKeyword", "seo_en_description"]);
assert.deepEqual(submittedLocaleFields.filter((field) => field.startsWith("translation_zh_")), ["translation_zh_name", "translation_zh_slug", "translation_zh_description"]);
assert.deepEqual(submittedLocaleFields.filter((field) => field.startsWith("seo_zh_")), ["seo_zh_title", "seo_zh_focusKeyword", "seo_zh_description"]);

const visiblePanelClass = categoryEditorPanelClass(true);
assert.match(visiblePanelClass, /\bgrid\b/);
assert.doesNotMatch(visiblePanelClass, /\bhidden\b/);
const hiddenPanelClass = categoryEditorPanelClass(false);
assert.equal(hiddenPanelClass, "hidden");
assert.doesNotMatch(hiddenPanelClass, /\b(grid|flex|block)\b/);

const editFormSource = readFileSync("src/components/admin/category-edit-form.tsx", "utf8");
const tabsSource = readFileSync("src/components/admin/category-editor-tabs.tsx", "utf8");
const aiSource = readFileSync("src/components/admin/category-ai-localization-panel.tsx", "utf8");
const seoSource = readFileSync("src/components/admin/category-seo-fields.tsx", "utf8");
const editPageSource = readFileSync("src/app/admin/categories/[id]/edit/page.tsx", "utf8");
const createFormSource = readFileSync("src/components/admin/category-create-form.tsx", "utf8");

assert.doesNotMatch(editFormSource, /type CategoryEditorTab/);
assert.doesNotMatch(editFormSource, /const \[activeTab, setActiveTab\]/);
assert.doesNotMatch(editFormSource, /const mainTabs/);
assert.equal((editFormSource.match(/<CategoryEditorTabs\b/g) ?? []).length, 1, "the editor should render one language tab list only");
assert.match(editFormSource, /activeTab=\{activeLocale\} onChange=\{setActiveLocale\}/);
for (const label of ["发布与排序", "AI 分类助手", "多语言内容"]) assert.match(editFormSource, new RegExp(label));
for (const removedLabel of ["发布设置", "分类内容完成度", "高级设置"]) assert.doesNotMatch(editFormSource, new RegExp(removedLabel));

assert.match(tabsSource, /role="tablist"/);
assert.match(tabsSource, /role="tab"/);
assert.match(tabsSource, /ArrowLeft/);
assert.match(tabsSource, /ArrowRight/);
assert.match(editFormSource, /orderedLocales\.map/);
assert.match(editFormSource, /aria-hidden=\{!active\}/);
assert.match(editFormSource, /categoryEditorPanelClass\(active/);
assert.match(editFormSource, /categoryEditorPanelClass\(active, "grid gap-6/);
assert.doesNotMatch(editFormSource, /\shidden=\{/);
assert.doesNotMatch(seoSource, /\shidden=\{/);
assert.doesNotMatch(editFormSource, /disabled=\{active/);

assert.match(editFormSource, /正在编辑：\{categoryLocaleLabels\[locale\]\}/);
assert.match(editFormSource, /内容和 SEO 已完成/);
assert.match(editFormSource, /缺少：\$\{missingFields\.join\("、"\)\}/);
assert.match(editFormSource, /CategorySeoLocaleFields locale=\{locale\}/);
assert.match(editFormSource, /英文名称 \*/);
assert.match(editFormSource, /英文描述/);
assert.match(editFormSource, /name=\{categoryTranslationInputName\(locale, "name"\)\}/);
assert.match(editFormSource, /name=\{categoryTranslationInputName\(locale, "slug"\)\}/);
assert.match(editFormSource, /name=\{categoryTranslationInputName\(locale, "description"\)\}/);
assert.match(seoSource, /name=\{categorySeoInputName\(locale, "title"\)\}/);
assert.match(seoSource, /name=\{categorySeoInputName\(locale, "focusKeyword"\)\}/);
assert.match(seoSource, /name=\{categorySeoInputName\(locale, "description"\)\}/);

assert.equal((editFormSource.match(/name="name"/g) ?? []).length, 1, "English name must have one submitted field");
assert.equal((editFormSource.match(/name="description"/g) ?? []).length, 1, "English description must have one submitted field");
assert.equal((editFormSource.match(/name="slug"/g) ?? []).length, 0, "the editor must not expose a separate global slug field");
assert.equal((editFormSource.match(/categoryTranslationInputName\(locale, "slug"\)/g) ?? []).length, 2, "English and non-English panels share the localized slug renderer");
assert.equal((seoSource.match(/name=\{categorySeoInputName\(locale, "title"\)\}/g) ?? []).length, 1, "SEO title should have one renderer");
assert.equal((seoSource.match(/name=\{categorySeoInputName\(locale, "focusKeyword"\)\}/g) ?? []).length, 1, "SEO keyword should have one renderer");
assert.equal((seoSource.match(/name=\{categorySeoInputName\(locale, "description"\)\}/g) ?? []).length, 1, "SEO description should have one renderer");
assert.equal((editFormSource.match(/<form\b/g) ?? []).length, 1, "the editor should contain one form only");
assert.doesNotMatch(editFormSource, /<CategorySeoFields\b/);

assert.equal((editFormSource.match(/AI 分类助手/g) ?? []).length, 1);
assert.match(editFormSource, /CategoryAiLocalizationPanel[^>]*embedded/);
assert.match(editFormSource, /CategorySeoAiPanel[^>]*embedded/);
assert.match(editFormSource, /xl:grid-cols-12/);
assert.doesNotMatch(editFormSource, /xl:grid-cols-2/);
assert.doesNotMatch(editFormSource, /<details[^>]*open/);
assert.match(aiSource, /generateCategoryLocalizationDraft/);
assert.match(seoSource, /generateCategorySeoDraft/);
assert.match(aiSource, /embedded \? \(/);
assert.match(seoSource, /if \(embedded\)/);
assert.match(editFormSource, /updateValues\(\(current\) => applyCategoryLocalizationDraft/);
assert.match(seoSource, /onChange\(\(current\) => applyCategorySeoDraft/);
assert.match(aiSource, /data-category-ai-control="content"[^>]*xl:col-span-7/);
assert.match(seoSource, /data-category-ai-control="seo"[^>]*xl:col-span-5/);
assert.match(aiSource, /data-category-ai-result="content"[^>]*col-span-full/);
assert.match(seoSource, /data-category-ai-result="seo"[^>]*col-span-full/);
assert.match(aiSource, /order-2 col-span-full/);
assert.match(seoSource, /order-3 col-span-full/);
assert.match(aiSource, /md:grid-cols-2 2xl:grid-cols-3/);
assert.match(seoSource, /md:grid-cols-2 2xl:grid-cols-3/);
assert.match(aiSource, /多语言内容草稿/);
assert.match(seoSource, /多语言 SEO 草稿/);
assert.match(aiSource, /生成各语言 Slug/);
assert.match(aiSource, /应用时允许覆盖已有 Slug/);
assert.doesNotMatch(aiSource, /高级选项/);
assert.match(seoSource, /生成依据/);
assert.match(seoSource, /准备状态/);
assert.match(seoSource, /translationCompletion\.completedNames/);
assert.match(seoSource, /translationCompletion\.completedSlugs/);
assert.match(seoSource, /translationCompletion\.completedDescriptions/);

assert.match(editFormSource, /sticky top-0 z-20/);
assert.match(editFormSource, /fixed inset-x-0 bottom-0/);
assert.match(editFormSource, /safe-area-inset-bottom/);
assert.match(editFormSource, /setIsDirty\(true\)/);
assert.doesNotMatch(editFormSource, /CategoryStatusToggle/);
assert.equal((editFormSource.match(/关联产品：/g) ?? []).length, 1, "product count should only appear in the sticky summary");
assert.doesNotMatch(editFormSource, /分类 ID/);
assert.equal((editFormSource.match(/发布状态/g) ?? []).length, 1);
assert.equal((editFormSource.match(/精确排序值/g) ?? []).length, 1);
assert.equal((editFormSource.match(/name="status"/g) ?? []).length, 1);
assert.equal((editFormSource.match(/name="sortOrder"/g) ?? []).length, 1);
assert.match(editFormSource, /aria-label="多语言内容完成度"/);
assert.doesNotMatch(editFormSource, /border-emerald-200 bg-emerald-50\/70/);
assert.match(editFormSource, /lg:grid-cols-12/);
assert.match(editFormSource, /lg:col-span-7/);
assert.match(editFormSource, /lg:col-span-5/);
assert.match(editFormSource, /min-h-32/);
assert.match(seoSource, /lg:grid-cols-12/);
assert.match(seoSource, /lg:col-span-7/);
assert.match(seoSource, /lg:col-span-5/);
assert.match(seoSource, /lg:col-span-12/);
assert.match(editFormSource, /title="根据当前语言名称生成 Slug"/);
assert.match(editFormSource, /aria-label="根据当前语言名称生成 Slug"/);
assert.doesNotMatch(aiSource, /min-w-\[720px\]/);
assert.doesNotMatch(seoSource, /min-w-\[760px\]/);

assert.match(editPageSource, /<details className="rounded-lg border border-destructive/);
assert.doesNotMatch(editPageSource, /<details[^>]*open/);
assert.match(createFormSource, /mode="create"/);
assert.match(createFormSource, /<CategorySeoFields/);
assert.doesNotMatch(createFormSource, /defaultOpen=\{false\}/);
assert.match(aiSource, /defaultOpen \?\? mode === "create"/);

console.log("Admin category editor language-centric layout checks passed.");
