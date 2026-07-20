import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  getCategorySeoCompletion,
  getCategoryTranslationCompletion,
  orderCategoryLocales,
  resolveInitialSeoLocale,
  resolveInitialTranslationLocale,
  applyCategoryLocalizationDraft,
  applyCategorySeoDraft,
  categoryEditorPanelClass
} from "../src/lib/admin/category-editor-state";
import { routing, type Locale } from "../src/i18n/routing";

function emptyCategoryFormValues() {
  return {
    name: "",
    slug: "",
    description: "",
    translations: Object.fromEntries(routing.locales.map((locale) => [locale, { name: "", description: "" }])) as Record<Locale, { name: string; description: string }>,
    seo: Object.fromEntries(routing.locales.map((locale) => [locale, { title: "", focusKeyword: "", description: "" }])) as Record<Locale, { title: string; focusKeyword: string; description: string }>
  };
}

const values = emptyCategoryFormValues();
values.name = "Physical Products";
values.description = "English description";
values.translations.zh = { name: "实体产品", description: "中文说明" };
values.translations.fr = { name: "", description: "" };
values.translations.es = { name: "Productos", description: "" };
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
  completedDescriptions: 2,
  missingNameLocales: ["fr"]
});
assert.equal(resolveInitialTranslationLocale(values, "zh", ["en", "zh", "fr"]), "fr");
assert.deepEqual(getCategorySeoCompletion(values, ["en", "zh", "fr"]), {
  total: 3,
  completed: 2,
  missingLocales: ["fr"]
});
assert.equal(resolveInitialSeoLocale(values, "zh", ["en", "zh", "fr"]), "fr");

const localizationDraft = {
  slug: "new-slug",
  translations: [
    { locale: "en" as const, name: "Replacement", description: "Replacement description" },
    { locale: "fr" as const, name: "Produits", description: "Description française" }
  ]
};
const fillOnly = applyCategoryLocalizationDraft(values, localizationDraft, { overwriteExisting: false, overwriteSlug: false });
assert.equal(fillOnly.name, "Physical Products");
assert.equal(fillOnly.translations.fr.name, "Produits");
const overwrite = applyCategoryLocalizationDraft(values, localizationDraft, { overwriteExisting: true, overwriteSlug: true });
assert.equal(overwrite.name, "Replacement");
assert.equal(overwrite.slug, "new-slug");

const seoDraft = {
  en: { title: "Replacement SEO", focusKeyword: "replacement", description: "Replacement meta" },
  fr: { title: "SEO français", focusKeyword: "produits", description: "Description SEO" }
};
assert.equal(applyCategorySeoDraft(values, seoDraft, false).seo.en.title, "English SEO");
assert.equal(applyCategorySeoDraft(values, seoDraft, false).seo.fr.title, "SEO français");
assert.equal(applyCategorySeoDraft(values, seoDraft, true).seo.en.title, "Replacement SEO");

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

for (const tab of ["分类内容", "SEO 设置", "链接与发布"]) assert.match(editFormSource, new RegExp(tab));
assert.doesNotMatch(editFormSource, /基础信息/);
assert.doesNotMatch(editFormSource, /分类设置/);
assert.match(tabsSource, /role="tablist"/);
assert.match(tabsSource, /role="tab"/);
assert.match(tabsSource, /ArrowLeft/);
assert.match(tabsSource, /ArrowRight/);
assert.match(tabsSource, /event\.key === "Home"/);
assert.match(tabsSource, /event\.key === "End"/);
assert.match(editFormSource, /role="tabpanel"/);
assert.match(editFormSource, /aria-hidden=\{activeTab !== "content"\}/);
assert.match(editFormSource, /aria-hidden=\{!active\}/);
assert.match(editFormSource, /categoryEditorPanelClass\(active/);
assert.match(seoSource, /categoryEditorPanelClass\(active/);
assert.doesNotMatch(editFormSource, /\shidden=\{/);
assert.doesNotMatch(seoSource, /\shidden=\{/);
assert.doesNotMatch(editFormSource, /\shidden=\{!active\}[^>]*className="grid/);
assert.doesNotMatch(seoSource, /\shidden=\{!active\}[^>]*className="grid/);
assert.doesNotMatch(editFormSource, /disabled=\{activeTab/);
assert.match(editFormSource, /sticky top-0 z-20/);
assert.match(editFormSource, /fixed inset-x-0 bottom-0/);
assert.match(editFormSource, /safe-area-inset-bottom/);
assert.match(editFormSource, /正在编辑：\{categoryLocaleLabels\[locale\]\}/);
assert.match(editFormSource, /英文名称 \*/);
assert.match(editFormSource, /英文描述/);
for (const label of ["中文", "英文", "西班牙语", "法语", "俄语", "阿拉伯语"]) assert.match(editFormSource, new RegExp(`${label}\\"?`));
assert.match(editFormSource, /defaultOpen=\{false\}/);
assert.match(editFormSource, /aiDefaultOpen=\{false\}/);
assert.match(editFormSource, /setIsDirty\(true\)/);
assert.match(editFormSource, /productCount/);
assert.equal((editFormSource.match(/name="name"/g) ?? []).length, 1, "English name must have one submitted field");
assert.equal((editFormSource.match(/name="description"/g) ?? []).length, 1, "English description must have one submitted field");
assert.equal((editFormSource.match(/name="slug"/g) ?? []).length, 1, "category slug must have one submitted field");
assert.equal((editFormSource.match(/<form\b/g) ?? []).length, 1, "the editor should contain one form only");
assert.doesNotMatch(editFormSource, /CategoryStatusToggle/);
assert.match(editFormSource, /<span className="text-muted-foreground">关联产品：\{category\.productCount\}<\/span>/);
assert.equal((editFormSource.match(/关联产品：/g) ?? []).length, 1, "product count should only appear in the sticky summary");
assert.doesNotMatch(editFormSource, /分类 ID/);
assert.match(editFormSource, /发布状态/);
assert.match(editFormSource, /分类链接 Slug/);
assert.match(editFormSource, /<details className="rounded-lg border bg-muted\/20">/);
assert.match(editFormSource, /精确排序值/);
assert.doesNotMatch(editFormSource, /<details[^>]*open/);
assert.match(editFormSource, /orderedLocales\.map/);
assert.match(editFormSource, /onChange=\{setActiveTranslationLocale\}/);
assert.match(seoSource, /orderedLocales\.map/);
assert.match(seoSource, /onChange=\{setActiveLocale\}/);
assert.doesNotMatch(aiSource, /min-w-\[720px\]/);
assert.doesNotMatch(seoSource, /min-w-\[760px\]/);
assert.match(aiSource, /grid gap-3 md:grid-cols-2/);
assert.match(seoSource, /grid gap-3 md:grid-cols-2/);
assert.match(aiSource, /覆盖已有内容并应用/);
assert.match(seoSource, /覆盖已有 SEO 并应用/);
assert.match(editPageSource, /<details className="rounded-lg border border-destructive/);
assert.doesNotMatch(editPageSource, /<details[^>]*open/);
assert.match(createFormSource, /mode="create"/);
assert.doesNotMatch(createFormSource, /defaultOpen=\{false\}/);

console.log("Admin category editor layout checks passed.");
