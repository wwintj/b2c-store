"use client";

import { useEffect, useState } from "react";
import { saveCategory } from "@/lib/admin/catalog-actions";
import type { CategoryLocalizationDraft } from "@/lib/ai/deepseek-category-localization";
import { getCategorySeoMetadata } from "@/lib/category-seo";
import { CategorySeoFields } from "@/components/admin/category-seo-fields";
import { useAdminUnsavedChanges } from "@/components/admin/unsaved-changes-provider";
import { Button } from "@/components/ui/button";
import {
  applyCategoryLocalizationDraft,
  CategoryAiLocalizationPanel,
  categoryLocaleLabels,
  categoryTranslationLocales,
  emptyCategoryFormValues,
  pickDefaultCategorySourceLocale,
  type CategoryFormValues
} from "@/components/admin/category-ai-localization-panel";

export const categoryEditFormId = "category-edit-form";
const unsavedSource = "category-edit-form";

export type CategoryEditFormCategory = {
  id: string;
  slug: string;
  sortOrder: number;
  isActive: boolean;
  metadata: unknown;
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
    values.translations[locale] = {
      name: translation?.name ?? "",
      description: translation?.description ?? ""
    };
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
    translations: {
      ...values.translations,
      [locale]: { ...values.translations[locale], [field]: value }
    }
  };
}

export function CategoryEditForm({ category, returnTo }: { category: CategoryEditFormCategory; returnTo: string }) {
  const [values, setValues] = useState<CategoryFormValues>(() => buildInitialValues(category));
  const [sortOrder, setSortOrder] = useState(String(category.sortOrder));
  const [status, setStatus] = useState(category.isActive ? "active" : "disabled");
  const [defaultSourceLocale] = useState(() => pickDefaultCategorySourceLocale(values));
  const { setUnsavedChangesSource } = useAdminUnsavedChanges();

  useEffect(() => () => setUnsavedChangesSource(unsavedSource, false), [setUnsavedChangesSource]);

  function markDirty() {
    setUnsavedChangesSource(unsavedSource, true);
  }

  function applyDraft(draft: CategoryLocalizationDraft, options: { overwriteExisting: boolean; overwriteSlug: boolean }) {
    setValues((current) => applyCategoryLocalizationDraft(current, draft, options));
    markDirty();
  }

  return (
    <form id={categoryEditFormId} action={saveCategory} onChange={markDirty} className="space-y-6">
      <input type="hidden" name="id" value={category.id} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <input type="hidden" name="translation_en_slug" value={values.slug} />

      <section className="space-y-4 rounded-lg border bg-card p-5">
        <div>
          <h2 className="text-lg font-semibold">基础信息</h2>
          <p className="mt-1 text-sm text-muted-foreground">修改分类默认内容和前台 Slug。</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-sm">
            <span className="font-medium">默认名称 *</span>
            <input name="name" value={values.name} onChange={(event) => setValues((current) => ({ ...current, name: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3" required />
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">Slug *</span>
            <input name="slug" value={values.slug} onChange={(event) => setValues((current) => ({ ...current, slug: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3 font-mono" required />
            <span className="block text-xs leading-5 text-amber-700 dark:text-amber-300">修改 Slug 可能影响前台链接和 SEO。除非确认需要，否则不要随意修改。</span>
          </label>
          <label className="space-y-2 text-sm md:col-span-2">
            <span className="font-medium">默认描述</span>
            <textarea name="description" value={values.description} onChange={(event) => setValues((current) => ({ ...current, description: event.target.value }))} className="min-h-24 w-full rounded-md border bg-background px-3 py-2" />
          </label>
        </div>
      </section>

      <section className="space-y-4 rounded-lg border bg-card p-5">
        <div>
          <h2 className="text-lg font-semibold">AI 多语言补全</h2>
          <p className="mt-1 text-sm text-muted-foreground">生成结果只会应用到当前表单，不会自动保存。</p>
        </div>
        <CategoryAiLocalizationPanel mode="edit" values={values} defaultSourceLocale={defaultSourceLocale} onApply={applyDraft} submitFormId={categoryEditFormId} submitButtonLabel="保存修改" />
      </section>

      <section className="space-y-4 rounded-lg border bg-card p-5">
        <div>
          <h2 className="text-lg font-semibold">多语言内容</h2>
          <p className="mt-1 text-sm text-muted-foreground">分类名称完整度按站点当前启用语言计算。</p>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {categoryTranslationLocales.map((locale) => (
            <fieldset key={locale} className="grid gap-3 rounded-md border bg-background p-4">
              <legend className="px-1 text-sm font-medium">{categoryLocaleLabels[locale]}</legend>
              <input name={`translation_${locale}_name`} value={values.translations[locale].name} onChange={(event) => setValues((current) => updateTranslation(current, locale, "name", event.target.value))} placeholder={`${categoryLocaleLabels[locale]}名称`} className="h-10 rounded-md border bg-background px-3" />
              <textarea name={`translation_${locale}_description`} value={values.translations[locale].description} onChange={(event) => setValues((current) => updateTranslation(current, locale, "description", event.target.value))} placeholder={`${categoryLocaleLabels[locale]}描述`} className="min-h-20 rounded-md border bg-background px-3 py-2" />
            </fieldset>
          ))}
        </div>
      </section>

      <section className="rounded-lg border bg-card p-5">
        <CategorySeoFields values={values} onChange={(updater) => { setValues((current) => updater(current)); markDirty(); }} submitFormId={categoryEditFormId} submitButtonLabel="保存修改" />
      </section>

      <section className="space-y-4 rounded-lg border bg-card p-5">
        <div>
          <h2 className="text-lg font-semibold">分类状态与排序</h2>
          <p className="mt-1 text-sm text-muted-foreground">列表页提供更直观的上移和下移；这里保留精确排序值设置。</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-sm"><span className="font-medium">排序值</span><input name="sortOrder" type="number" value={sortOrder} onChange={(event) => setSortOrder(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3" /></label>
          <label className="space-y-2 text-sm"><span className="font-medium">状态</span><select name="status" value={status} onChange={(event) => setStatus(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3"><option value="active">已启用</option><option value="disabled">已停用</option></select></label>
        </div>
      </section>

      <div className="flex justify-end"><Button type="submit">保存修改</Button></div>
    </form>
  );
}
