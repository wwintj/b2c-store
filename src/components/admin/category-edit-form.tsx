"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Locale } from "@/i18n/routing";
import { saveCategory } from "@/lib/admin/catalog-actions";
import type { CategoryLocalizationDraft } from "@/lib/ai/deepseek-category-localization";
import { getCategorySeoMetadata } from "@/lib/category-seo";
import { normalizeCategoryLocalizedSlug } from "@/lib/category-localized-slug";
import {
  applyCategoryLocalizationDraft,
  categoryEditorPanelClass,
  categoryTranslationInputName,
  getCategoryLocaleContent,
  getCategorySeoCompletion,
  getCategoryTranslationCompletion,
  isCategorySeoLocaleComplete,
  normalizeCategoryEnabledLocales,
  orderCategoryLocales,
  resolveInitialCategoryEditorLocale
} from "@/lib/admin/category-editor-state";
import { CategoryEditorSubmitButton } from "@/components/admin/category-editor-submit-button";
import { CategoryEditorTabs } from "@/components/admin/category-editor-tabs";
import { CategorySeoAiPanel, CategorySeoLocaleFields } from "@/components/admin/category-seo-fields";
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
  translations: Array<{ locale: string; name: string; slug: string; description: string | null }>;
};

function buildInitialValues(category: CategoryEditFormCategory): CategoryFormValues {
  const values = emptyCategoryFormValues();
  const english = category.translations.find((item) => item.locale === "en") ?? category.translations[0];
  values.name = english?.name ?? "";
  values.slug = english?.slug ?? category.slug;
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
    values.translations[locale] = { name: translation?.name ?? "", slug: translation?.slug ?? "", description: translation?.description ?? "" };
  }
  return values;
}

function updateTranslation(
  values: CategoryFormValues,
  locale: (typeof categoryTranslationLocales)[number],
  field: "name" | "slug" | "description",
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
  const [defaultSourceLocale] = useState(() => pickDefaultCategorySourceLocale(values));
  const orderedLocales = orderCategoryLocales(defaultLocale, enabledLocales);
  const activeLocales = normalizeCategoryEnabledLocales(enabledLocales);
  const [activeLocale, setActiveLocale] = useState<Locale>(() => (
    resolveInitialCategoryEditorLocale(values, defaultLocale, enabledLocales)
  ));
  const { setUnsavedChangesSource } = useAdminUnsavedChanges();
  const translationCompletion = getCategoryTranslationCompletion(values, activeLocales);
  const seoCompletion = getCategorySeoCompletion(values, activeLocales);
  const allComplete = translationCompletion.completedNames === translationCompletion.total
    && translationCompletion.completedSlugs === translationCompletion.total
    && translationCompletion.completedDescriptions === translationCompletion.total
    && seoCompletion.completed === seoCompletion.total;
  const missingItems = [
    ...translationCompletion.missingNameLocales.map((locale) => `${categoryLocaleFieldLabels[locale]}名称`),
    ...translationCompletion.missingSlugLocales.map((locale) => `${categoryLocaleFieldLabels[locale]} Slug`),
    ...translationCompletion.missingDescriptionLocales.map((locale) => `${categoryLocaleFieldLabels[locale]}描述`),
    ...seoCompletion.missingLocales.map((locale) => `${categoryLocaleFieldLabels[locale]} SEO`)
  ];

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

  const localeTabs = orderedLocales.map((locale) => {
    const content = getCategoryLocaleContent(values, locale);
    return {
      id: locale,
      label: categoryLocaleLabels[locale],
      status: content.name.trim() && content.slug.trim() && isCategorySeoLocaleComplete(values, locale) ? "complete" as const : "incomplete" as const,
      disabledLabel: activeLocales.includes(locale) ? undefined : "未启用"
    };
  });

  return (
    <form id={categoryEditFormId} action={saveCategory} className="space-y-6 pb-24 md:pb-0">
      <input type="hidden" name="id" value={category.id} />
      <input type="hidden" name="returnTo" value={returnTo} />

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

      <section className="space-y-4 rounded-lg border bg-card p-5">
        <div><h2 className="text-lg font-semibold">发布设置</h2><p className="mt-1 text-sm text-muted-foreground">各语言 URL 请在对应语言面板中维护；这里仅控制分类是否在前台展示。</p></div>
        <label className="block max-w-md space-y-2 text-sm"><span className="font-medium">发布状态</span><select name="status" value={status} onChange={(event) => { setStatus(event.target.value); markDirty(); }} className="h-10 w-full rounded-md border bg-background px-3"><option value="active">已启用</option><option value="disabled">已停用</option></select><span className="block text-xs leading-5 text-muted-foreground">停用后分类数据仍会保留，但不会作为正常前台分类展示。</span></label>
      </section>

      <details className="rounded-lg border bg-muted/20">
        <summary className="cursor-pointer list-none p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="text-base font-semibold">AI 分类助手</h2><p className="mt-1 text-xs leading-5 text-muted-foreground">使用 AI 补全多语言名称、描述和 SEO。AI 只修改当前表单，不会自动保存。</p></div>
            <span className="rounded-md border bg-background px-2.5 py-1 text-xs text-muted-foreground">展开使用</span>
          </div>
        </summary>
        <div className="grid gap-4 border-t p-4 xl:grid-cols-2">
          <CategoryAiLocalizationPanel mode="edit" values={values} defaultSourceLocale={defaultSourceLocale} onApply={applyDraft} submitFormId={categoryEditFormId} submitButtonLabel="保存修改" compact enabledLocales={activeLocales} embedded />
          <CategorySeoAiPanel values={values} onChange={updateValues} submitFormId={categoryEditFormId} submitButtonLabel="保存修改" defaultLocale={defaultLocale} enabledLocales={activeLocales} embedded />
        </div>
      </details>

      <section className={`rounded-lg border px-4 py-3 ${allComplete ? "border-emerald-200 bg-emerald-50/70 dark:border-emerald-900 dark:bg-emerald-950/40" : "border-amber-200 bg-amber-50/70 dark:border-amber-900 dark:bg-amber-950/40"}`}>
        <h2 className="text-sm font-semibold">分类内容完成度</h2>
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
          <span>名称：{translationCompletion.completedNames}/{translationCompletion.total}</span>
          <span>Slug：{translationCompletion.completedSlugs}/{translationCompletion.total}</span>
          <span>描述：{translationCompletion.completedDescriptions}/{translationCompletion.total}</span>
          <span>SEO：{seoCompletion.completed}/{seoCompletion.total}</span>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{missingItems.length ? `待完善：${missingItems.join("、")}` : "所有启用语言的内容与 SEO 均已完成。"}</p>
      </section>

      <CategoryEditorTabs ariaLabel="分类编辑语言" idPrefix="category-editor-locale" tabs={localeTabs} activeTab={activeLocale} onChange={setActiveLocale} compact />

      <div>
        {orderedLocales.map((locale) => {
          const active = locale === activeLocale;
          const content = getCategoryLocaleContent(values, locale);
          const fieldLabel = categoryLocaleFieldLabels[locale];
          return (
            <fieldset
              key={locale}
              id={`category-editor-locale-panel-${locale}`}
              role="tabpanel"
              aria-labelledby={`category-editor-locale-tab-${locale}`}
              aria-hidden={!active}
              dir={locale === "ar" ? "rtl" : "ltr"}
              className={categoryEditorPanelClass(active, "grid gap-6 rounded-lg border bg-card p-5")}
            >
              <legend className="text-base font-semibold">正在编辑：{categoryLocaleLabels[locale]}</legend>
              <section className="space-y-4">
                <div><h3 className="text-base font-semibold">{fieldLabel}内容</h3>{locale === "en" ? <p className="mt-1 text-xs text-muted-foreground">英文内容同时作为分类的基础回退内容。</p> : null}</div>
                {locale === "en" ? (
                  <div className="grid gap-4">
                    <label className="space-y-2 text-sm"><span className="font-medium">英文名称 *</span><input name="name" value={values.name} onChange={(event) => updateValues((current) => ({ ...current, name: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3" required /></label>
                    <label className="space-y-2 text-sm"><span className="font-medium">English Slug *</span><div className="flex flex-col gap-2 sm:flex-row"><input name={categoryTranslationInputName(locale, "slug")} value={values.slug} onChange={(event) => updateValues((current) => ({ ...current, slug: event.target.value }))} className="h-10 min-w-0 flex-1 rounded-md border bg-background px-3 font-mono" required dir="ltr" /><Button type="button" variant="outline" onClick={() => updateValues((current) => ({ ...current, slug: normalizeCategoryLocalizedSlug(current.name) }))}>根据名称生成</Button></div><span className="block text-xs leading-5 text-muted-foreground">用于 English 分类页面 URL，并同步作为旧版全局分类链接的兼容值。</span></label>
                    <label className="space-y-2 text-sm"><span className="font-medium">英文描述</span><textarea name="description" value={values.description} onChange={(event) => updateValues((current) => ({ ...current, description: event.target.value }))} className="min-h-28 w-full rounded-md border bg-background px-3 py-2" /></label>
                  </div>
                ) : (
                  <div className="grid gap-4">
                    <label className="space-y-2 text-sm"><span className="font-medium">{fieldLabel}名称</span><input name={categoryTranslationInputName(locale, "name")} value={content.name} onChange={(event) => updateValues((current) => updateTranslation(current, locale, "name", event.target.value))} className="h-10 w-full rounded-md border bg-background px-3" /></label>
                    <label className="space-y-2 text-sm"><span className="font-medium">{fieldLabel} Slug</span><div className="flex flex-col gap-2 sm:flex-row"><input name={categoryTranslationInputName(locale, "slug")} value={content.slug} onChange={(event) => updateValues((current) => updateTranslation(current, locale, "slug", event.target.value))} className="h-10 min-w-0 flex-1 rounded-md border bg-background px-3 font-mono" dir="ltr" /><Button type="button" variant="outline" onClick={() => updateValues((current) => updateTranslation(current, locale, "slug", normalizeCategoryLocalizedSlug(getCategoryLocaleContent(current, locale).name)))}>根据名称生成</Button></div><span className="block text-xs leading-5 text-muted-foreground">用于该语言分类页面 URL，只能使用小写英文字母、数字和短横线。</span></label>
                    <label className="space-y-2 text-sm"><span className="font-medium">{fieldLabel}描述</span><textarea name={categoryTranslationInputName(locale, "description")} value={content.description} onChange={(event) => updateValues((current) => updateTranslation(current, locale, "description", event.target.value))} className="min-h-28 w-full rounded-md border bg-background px-3 py-2" /></label>
                  </div>
                )}
              </section>
              <CategorySeoLocaleFields locale={locale} values={values} onChange={updateValues} headingLabel={fieldLabel} />
            </fieldset>
          );
        })}
      </div>

      <details className="rounded-lg border bg-muted/20">
        <summary className="cursor-pointer list-none p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-sm font-semibold">高级设置</h2><p className="mt-1 text-xs text-muted-foreground">通常请在分类列表使用“上移 / 下移”调整分类顺序。</p></div><span className="rounded-md border bg-background px-2.5 py-1 text-xs text-muted-foreground">展开</span></div></summary>
        <div className="border-t p-4">
          <label className="block max-w-md space-y-2 text-sm"><span className="font-medium">精确排序值</span><input name="sortOrder" type="number" value={sortOrder} onChange={(event) => { setSortOrder(event.target.value); markDirty(); }} className="h-10 w-full rounded-md border bg-background px-3" /><span className="block text-xs leading-5 text-muted-foreground">数字越小越靠前。普通排序建议返回分类列表操作。</span></label>
        </div>
      </details>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 px-4 pt-3 shadow-[0_-4px_16px_rgba(0,0,0,0.08)] backdrop-blur [padding-bottom:calc(env(safe-area-inset-bottom)+0.75rem)] md:hidden">
        <div className="mx-auto flex max-w-screen-sm items-center justify-between gap-3">
          <span className={`text-sm font-medium ${isDirty ? "text-amber-700 dark:text-amber-300" : "text-muted-foreground"}`}>{isDirty ? "未保存修改" : "所有修改已保存"}</span>
          <CategoryEditorSubmitButton formId={categoryEditFormId} />
        </div>
      </div>
    </form>
  );
}
