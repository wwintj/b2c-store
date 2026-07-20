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
  applyCategoryLocalizationDraft
} from "@/lib/admin/category-editor-state";
import { CategorySeoFields } from "@/components/admin/category-seo-fields";
import { CategoryEditorSubmitButton } from "@/components/admin/category-editor-submit-button";
import { CategoryEditorTabs } from "@/components/admin/category-editor-tabs";
import { CategoryStatusToggle } from "@/components/admin/category-status-toggle";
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
type CategoryEditorTab = "basic" | "translations" | "seo" | "settings";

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
  const [activeTab, setActiveTab] = useState<CategoryEditorTab>("basic");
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
    { id: "basic" as const, label: "基础信息" },
    { id: "translations" as const, label: `多语言内容 ${translationCompletion.completedNames}/${translationCompletion.total}` },
    { id: "seo" as const, label: `SEO 设置 ${seoCompletion.completed}/${seoCompletion.total}` },
    { id: "settings" as const, label: "分类设置" }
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
      <input type="hidden" name="editAfterToggle" value="true" />
      <input type="hidden" name="translation_en_slug" value={values.slug} />

      <div className="sticky top-0 z-20 -mx-2 rounded-lg border bg-background/95 p-3 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-background/90 md:mx-0">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            <CategoryEditorSubmitButton formId={categoryEditFormId} />
            {category.isActive ? <Button asChild variant="outline"><a href={publicHref} target="_blank" rel="noopener noreferrer">查看前台</a></Button> : null}
            <CategoryStatusToggle active={category.isActive} />
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className={category.isActive ? "rounded-full bg-emerald-100 px-2.5 py-1 font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" : "rounded-full bg-muted px-2.5 py-1 font-medium text-muted-foreground"}>{category.isActive ? "已启用" : "已停用"}</span>
            <span className="text-muted-foreground">关联产品：{category.productCount}</span>
            <Button asChild variant="ghost"><Link href={returnTo}>返回分类列表</Link></Button>
          </div>
        </div>
      </div>

      <CategoryEditorTabs ariaLabel="分类编辑区域" idPrefix="category-editor" tabs={mainTabs} activeTab={activeTab} onChange={setActiveTab} />

      <section id="category-editor-panel-basic" role="tabpanel" aria-labelledby="category-editor-tab-basic" hidden={activeTab !== "basic"} className="space-y-4 rounded-lg border bg-card p-5">
        <div><h2 className="text-lg font-semibold">基础信息</h2><p className="mt-1 text-sm text-muted-foreground">英文内容同时作为分类的基础回退内容。</p></div>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-sm"><span className="font-medium">英文 / 默认名称 *</span><input name="name" value={values.name} onChange={(event) => updateValues((current) => ({ ...current, name: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3" required /></label>
          <label className="space-y-2 text-sm"><span className="font-medium">Slug *</span><input name="slug" value={values.slug} onChange={(event) => updateValues((current) => ({ ...current, slug: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3 font-mono" required /><span className="block text-xs leading-5 text-amber-700 dark:text-amber-300">修改 Slug 可能影响前台链接和 SEO。除非确认需要，否则不要随意修改。</span></label>
          <label className="space-y-2 text-sm md:col-span-2"><span className="font-medium">英文 / 默认描述</span><textarea name="description" value={values.description} onChange={(event) => updateValues((current) => ({ ...current, description: event.target.value }))} className="min-h-28 w-full rounded-md border bg-background px-3 py-2" /></label>
        </div>
      </section>

      <section id="category-editor-panel-translations" role="tabpanel" aria-labelledby="category-editor-tab-translations" hidden={activeTab !== "translations"} className="space-y-5 rounded-lg border bg-card p-5">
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
              <fieldset key={locale} id={`category-translation-locale-panel-${locale}`} role="tabpanel" aria-labelledby={`category-translation-locale-tab-${locale}`} hidden={!active} dir={locale === "ar" ? "rtl" : "ltr"} className="grid gap-4 rounded-md border bg-background p-4">
                <legend className="sr-only">{categoryLocaleLabels[locale]}内容</legend>
                {locale === "en" ? (
                  <>
                    <label className="space-y-2 text-sm"><span className="font-medium">语言名称</span><input value={values.name} onChange={(event) => updateValues((current) => ({ ...current, name: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3" /></label>
                    <label className="space-y-2 text-sm"><span className="font-medium">语言描述</span><textarea value={values.description} onChange={(event) => updateValues((current) => ({ ...current, description: event.target.value }))} className="min-h-28 w-full rounded-md border bg-background px-3 py-2" /></label>
                  </>
                ) : (
                  <>
                    <label className="space-y-2 text-sm"><span className="font-medium">语言名称</span><input name={`translation_${locale}_name`} value={content.name} onChange={(event) => updateValues((current) => updateTranslation(current, locale, "name", event.target.value))} className="h-10 w-full rounded-md border bg-background px-3" /></label>
                    <label className="space-y-2 text-sm"><span className="font-medium">语言描述</span><textarea name={`translation_${locale}_description`} value={content.description} onChange={(event) => updateValues((current) => updateTranslation(current, locale, "description", event.target.value))} className="min-h-28 w-full rounded-md border bg-background px-3 py-2" /></label>
                  </>
                )}
              </fieldset>
            );
          })}
        </div>
      </section>

      <section id="category-editor-panel-seo" role="tabpanel" aria-labelledby="category-editor-tab-seo" hidden={activeTab !== "seo"} className="rounded-lg border bg-card p-5">
        <CategorySeoFields values={values} onChange={updateValues} submitFormId={categoryEditFormId} submitButtonLabel="保存修改" defaultLocale={defaultLocale} enabledLocales={activeLocales} aiDefaultOpen={false} />
      </section>

      <section id="category-editor-panel-settings" role="tabpanel" aria-labelledby="category-editor-tab-settings" hidden={activeTab !== "settings"} className="space-y-4 rounded-lg border bg-card p-5">
        <div><h2 className="text-lg font-semibold">分类设置</h2><p className="mt-1 text-sm text-muted-foreground">通常请在分类列表使用“上移 / 下移”调整顺序；这里的排序值用于精确设置。</p></div>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-sm"><span className="font-medium">状态</span><select name="status" value={status} onChange={(event) => { setStatus(event.target.value); markDirty(); }} className="h-10 w-full rounded-md border bg-background px-3"><option value="active">已启用</option><option value="disabled">已停用</option></select></label>
          <label className="space-y-2 text-sm"><span className="font-medium">排序值</span><input name="sortOrder" type="number" value={sortOrder} onChange={(event) => { setSortOrder(event.target.value); markDirty(); }} className="h-10 w-full rounded-md border bg-background px-3" /></label>
          <div className="rounded-md border bg-muted/20 p-3 text-sm"><p className="font-medium">关联产品</p><Link href={`/admin/products?category=${encodeURIComponent(category.slug)}`} className="mt-1 inline-block text-primary hover:underline">当前关联 {category.productCount} 个产品</Link></div>
          <div className="rounded-md border bg-muted/20 p-3 text-sm"><p className="font-medium">分类 ID</p><code className="mt-1 block break-all text-xs text-muted-foreground">{category.id}</code></div>
        </div>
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
