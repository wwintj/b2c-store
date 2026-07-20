"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Locale } from "@/i18n/routing";
import { saveCategory } from "@/lib/admin/catalog-actions";
import type { CategoryLocalizationDraft } from "@/lib/ai/deepseek-category-localization";
import { getCategorySeoMetadata } from "@/lib/category-seo";
import {
  getCategoryLocaleContent,
  getCategorySeoCompletion,
  getCategoryTranslationCompletion,
  normalizeCategoryEnabledLocales,
  orderCategoryLocales,
  resolveInitialTranslationLocale,
  applyCategoryLocalizationDraft,
  categoryEditorPanelClass
} from "@/lib/admin/category-editor-state";
import { CategorySeoFields } from "@/components/admin/category-seo-fields";
import { CategoryEditorSubmitButton } from "@/components/admin/category-editor-submit-button";
import { CategoryEditorTabs } from "@/components/admin/category-editor-tabs";
import { useAdminUnsavedChanges } from "@/components/admin/unsaved-changes-provider";
import { Button } from "@/components/ui/button";
import {
  CategoryAiLocalizationPanel,
  categoryLocaleLabels,
  categoryTranslationLocales,
  emptyCategoryFormValues,
  pickDefaultCategorySourceLocale,
  type CategoryFormValues
} from "@/components/admin/category-ai-localization-panel";

export const categoryEditFormId = "category-edit-form";
const unsavedSource = "category-edit-form";
type CategoryEditorTab = "content" | "seo" | "publishing";

const categoryLocaleFieldLabels: Record<Locale, string> = {
  zh: "中文",
  en: "英文",
  es: "西班牙语",
  fr: "法语",
  ru: "俄语",
  ar: "阿拉伯语"
};

export type CategoryEditFormCategory = {
  id: string;
  slug: string;
  sortOrder: number;
  isActive: boolean;
  metadata: unknown;
  productCount: number;
  translations: Array<{ locale: string; name: string; description: string | null }>;
};

function buildInitialValues(category: CategoryEditFormCategory): CategoryFormValues {
  const values = emptyCategoryFormValues();
  const english = category.translations.find((item) => item.locale === "en") ?? category.translations[0];
  values.name = english?.name ?? "";
  values.slug = category.slug;
  values.description = english?.description ?? "";
  const seo = getCategorySeoMetadata(category.metadata);
  for (const locale of Object.keys(values.seo) as Array<keyof typeof values.seo>) {
    values.seo[locale] = {
      title: seo[locale]?.title ?? "",
      focusKeyword: seo[locale]?.focusKeyword ?? "",
      description: seo[locale]?.description ?? ""
    };
  }
  for (const locale of categoryTranslationLocales) {
    const translation = category.translations.find((item) => item.locale === locale);
    values.translations[locale] = { name: translation?.name ?? "", description: translation?.description ?? "" };
  }
  return values;
}

function updateTranslation(
  values: CategoryFormValues,
  locale: (typeof categoryTranslationLocales)[number],
  field: "name" | "description",
  value: string
) {
  return {
    ...values,
    translations: { ...values.translations, [locale]: { ...values.translations[locale], [field]: value } }
  };
}

export function CategoryEditForm({
  category,
  returnTo,
  publicHref,
  defaultLocale,
  enabledLocales
}: {
  category: CategoryEditFormCategory;
  returnTo: string;
  publicHref: string;
  defaultLocale: Locale;
  enabledLocales: readonly Locale[];
}) {
  const [values, setValues] = useState<CategoryFormValues>(() => buildInitialValues(category));
  const [sortOrder, setSortOrder] = useState(String(category.sortOrder));
  const [status, setStatus] = useState(category.isActive ? "active" : "disabled");
  const [isDirty, setIsDirty] = useState(false);
  const [activeTab, setActiveTab] = useState<CategoryEditorTab>("content");
  const [defaultSourceLocale] = useState(() => pickDefaultCategorySourceLocale(values));
  const orderedLocales = orderCategoryLocales(defaultLocale, enabledLocales);
  const activeLocales = normalizeCategoryEnabledLocales(enabledLocales);
  const [activeTranslationLocale, setActiveTranslationLocale] = useState<Locale>(() => (
    resolveInitialTranslationLocale(values, defaultLocale, enabledLocales)
  ));
  const { setUnsavedChangesSource } = useAdminUnsavedChanges();
  const translationCompletion = getCategoryTranslationCompletion(values, activeLocales);
  const seoCompletion = getCategorySeoCompletion(values, activeLocales);

  useEffect(() => () => setUnsavedChangesSource(unsavedSource, false), [setUnsavedChangesSource]);

  function markDirty() {
    setIsDirty(true);
    setUnsavedChangesSource(unsavedSource, true);
  }

  function updateValues(updater: (current: CategoryFormValues) => CategoryFormValues) {
    setValues((current) => updater(current));
    markDirty();
  }

  function applyDraft(draft: CategoryLocalizationDraft, options: { overwriteExisting: boolean; overwriteSlug: boolean }) {
    updateValues((current) => applyCategoryLocalizationDraft(current, draft, options));
  }

  const mainTabs = [
    { id: "content" as const, label: `分类内容 ${translationCompletion.completedNames}/${translationCompletion.total}` },
    { id: "seo" as const, label: `SEO 设置 ${seoCompletion.completed}/${seoCompletion.total}` },
    { id: "publishing" as const, label: "链接与发布" }
  ];
  const localeTabs = orderedLocales.map((locale) => {
    const content = getCategoryLocaleContent(values, locale);
    return {
      id: locale,
      label: categoryLocaleLabels[locale],
      status: content.name.trim() ? "complete" as const : "incomplete" as const,
      disabledLabel: activeLocales.includes(locale) ? undefined : "未启用"
    };
  });

  return (
    <form id={categoryEditFormId} action={saveCategory} className="space-y-6 pb-24 md:pb-0">
      <input type="hidden" name="id" value={category.id} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <input type="hidden" name="translation_en_slug" value={values.slug} />

      <div className="sticky top-0 z-20 -mx-2 rounded-lg border bg-background/95 p-3 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-background/90 md:mx-0">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            <CategoryEditorSubmitButton formId={categoryEditFormId} />
            {category.isActive ? <Button asChild variant="outline"><a href={publicHref} target="_blank" rel="noopener noreferrer">查看前台</a></Button> : null}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className={status === "active" ? "rounded-full bg-emerald-100 px-2.5 py-1 font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" : "rounded-full bg-muted px-2.5 py-1 font-medium text-muted-foreground"}>{status === "active" ? "已启用" : "已停用"}</span>
            <span className="text-muted-foreground">关联产品：{category.productCount}</span>
            <Button asChild variant="ghost"><Link href={returnTo}>返回分类列表</Link></Button>
          </div>
        </div>
      </div>

      <CategoryEditorTabs ariaLabel="分类编辑区域" idPrefix="category-editor" tabs={mainTabs} activeTab={activeTab} onChange={setActiveTab} />

      <section
        id="category-editor-panel-content"
        role="tabpanel"
        aria-labelledby="category-editor-tab-content"
        aria-hidden={activeTab !== "content"}
        className={categoryEditorPanelClass(activeTab === "content", "space-y-5 rounded-lg border bg-card p-5")}
      >
        <div className={`rounded-md border px-4 py-3 ${translationCompletion.completedNames === translationCompletion.total ? "border-emerald-200 bg-emerald-50/70 dark:border-emerald-900 dark:bg-emerald-950/40" : "border-amber-200 bg-amber-50/70 dark:border-amber-900 dark:bg-amber-950/40"}`}>
          <p className="text-sm font-semibold">名称：{translationCompletion.completedNames}/{translationCompletion.total} 已完成</p>
          <p className="mt-1 text-xs text-muted-foreground">描述：{translationCompletion.completedDescriptions}/{translationCompletion.total} 已完成</p>
          <p className="mt-1 text-xs text-muted-foreground">{translationCompletion.missingNameLocales.length ? `缺失语言：${translationCompletion.missingNameLocales.map((locale) => categoryLocaleLabels[locale]).join("、")}` : "所有启用语言名称均已填写"}</p>
        </div>

        <CategoryAiLocalizationPanel mode="edit" values={values} defaultSourceLocale={defaultSourceLocale} onApply={applyDraft} submitFormId={categoryEditFormId} submitButtonLabel="保存修改" defaultOpen={false} compact enabledLocales={activeLocales} />
        <CategoryEditorTabs ariaLabel="分类内容语言" idPrefix="category-translation-locale" tabs={localeTabs} activeTab={activeTranslationLocale} onChange={setActiveTranslationLocale} compact />
        <div>
          {orderedLocales.map((locale) => {
            const active = locale === activeTranslationLocale;
            const content = getCategoryLocaleContent(values, locale);
            return (
              <fieldset
                key={locale}
                id={`category-translation-locale-panel-${locale}`}
                role="tabpanel"
                aria-labelledby={`category-translation-locale-tab-${locale}`}
                aria-hidden={!active}
                dir={locale === "ar" ? "rtl" : "ltr"}
                className={categoryEditorPanelClass(active, "grid gap-4 rounded-md border bg-background p-4")}
              >
                <legend className="text-base font-semibold">正在编辑：{categoryLocaleLabels[locale]}</legend>
                {locale === "en" ? (
                  <>
                    <p className="text-xs text-muted-foreground">英文内容同时作为分类的基础回退内容。</p>
                    <label className="space-y-2 text-sm"><span className="font-medium">英文名称 *</span><input name="name" value={values.name} onChange={(event) => updateValues((current) => ({ ...current, name: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3" required /></label>
                    <label className="space-y-2 text-sm"><span className="font-medium">英文描述</span><textarea name="description" value={values.description} onChange={(event) => updateValues((current) => ({ ...current, description: event.target.value }))} className="min-h-28 w-full rounded-md border bg-background px-3 py-2" /></label>
                  </>
                ) : (
                  <>
                    <label className="space-y-2 text-sm"><span className="font-medium">{categoryLocaleFieldLabels[locale]}名称</span><input name={`translation_${locale}_name`} value={content.name} onChange={(event) => updateValues((current) => updateTranslation(current, locale, "name", event.target.value))} className="h-10 w-full rounded-md border bg-background px-3" /></label>
                    <label className="space-y-2 text-sm"><span className="font-medium">{categoryLocaleFieldLabels[locale]}描述</span><textarea name={`translation_${locale}_description`} value={content.description} onChange={(event) => updateValues((current) => updateTranslation(current, locale, "description", event.target.value))} className="min-h-28 w-full rounded-md border bg-background px-3 py-2" /></label>
                  </>
                )}
              </fieldset>
            );
          })}
        </div>
      </section>

      <section
        id="category-editor-panel-seo"
        role="tabpanel"
        aria-labelledby="category-editor-tab-seo"
        aria-hidden={activeTab !== "seo"}
        className={categoryEditorPanelClass(activeTab === "seo", "rounded-lg border bg-card p-5")}
      >
        <CategorySeoFields values={values} onChange={updateValues} submitFormId={categoryEditFormId} submitButtonLabel="保存修改" defaultLocale={defaultLocale} enabledLocales={activeLocales} aiDefaultOpen={false} />
      </section>

      <section
        id="category-editor-panel-publishing"
        role="tabpanel"
        aria-labelledby="category-editor-tab-publishing"
        aria-hidden={activeTab !== "publishing"}
        className={categoryEditorPanelClass(activeTab === "publishing", "space-y-5 rounded-lg border bg-card p-5")}
      >
        <div><h2 className="text-lg font-semibold">链接与发布</h2><p className="mt-1 text-sm text-muted-foreground">管理前台链接和分类发布状态。</p></div>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-sm"><span className="font-medium">分类链接 Slug *</span><input name="slug" value={values.slug} onChange={(event) => updateValues((current) => ({ ...current, slug: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3 font-mono" required /><span className="block text-xs leading-5 text-amber-700 dark:text-amber-300">修改 Slug 可能影响前台链接和 SEO。除非确认需要，否则不要随意修改。</span></label>
          <label className="space-y-2 text-sm"><span className="font-medium">发布状态</span><select name="status" value={status} onChange={(event) => { setStatus(event.target.value); markDirty(); }} className="h-10 w-full rounded-md border bg-background px-3"><option value="active">已启用</option><option value="disabled">已停用</option></select><span className="block text-xs leading-5 text-muted-foreground">停用后分类数据仍会保留，但不会继续作为正常前台分类展示。</span></label>
        </div>
        <details className="rounded-lg border bg-muted/20">
          <summary className="cursor-pointer list-none p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-sm font-semibold">高级设置</h3><p className="mt-1 text-xs text-muted-foreground">通常请在分类列表使用“上移 / 下移”调整分类顺序。</p></div><span className="rounded-md border bg-background px-2.5 py-1 text-xs text-muted-foreground">展开</span></div></summary>
          <div className="border-t p-4">
            <label className="block max-w-md space-y-2 text-sm"><span className="font-medium">精确排序值</span><input name="sortOrder" type="number" value={sortOrder} onChange={(event) => { setSortOrder(event.target.value); markDirty(); }} className="h-10 w-full rounded-md border bg-background px-3" /><span className="block text-xs leading-5 text-muted-foreground">数字越小越靠前。普通排序建议返回分类列表使用“上移 / 下移”。</span></label>
          </div>
        </details>
      </section>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 px-4 pt-3 shadow-[0_-4px_16px_rgba(0,0,0,0.08)] backdrop-blur [padding-bottom:calc(env(safe-area-inset-bottom)+0.75rem)] md:hidden">
        <div className="mx-auto flex max-w-screen-sm items-center justify-between gap-3">
          <span className={`text-sm font-medium ${isDirty ? "text-amber-700 dark:text-amber-300" : "text-muted-foreground"}`}>{isDirty ? "未保存修改" : "所有修改已保存"}</span>
          <CategoryEditorSubmitButton formId={categoryEditFormId} />
        </div>
      </div>
    </form>
  );
}
