"use client";

import { useEffect, useState } from "react";
import { saveCategory } from "@/lib/admin/catalog-actions";
import type { CategoryLocalizationDraft } from "@/lib/ai/deepseek-category-localization";
import { applyCategoryLocalizationDraft } from "@/lib/admin/category-editor-state";
import { normalizeCategoryLocalizedSlug } from "@/lib/category-localized-slug";
import { CategorySeoFields } from "@/components/admin/category-seo-fields";
import { useAdminUnsavedChanges } from "@/components/admin/unsaved-changes-provider";
import { Button } from "@/components/ui/button";
import {
  CategoryAiLocalizationPanel,
  categoryLocaleLabels,
  categoryTranslationLocales,
  emptyCategoryFormValues,
  type CategoryFormValues
} from "@/components/admin/category-ai-localization-panel";

export const categoryCreateFormId = "category-create-form";
const unsavedSource = "category-create-form";

function updateTranslation(
  values: CategoryFormValues,
  locale: (typeof categoryTranslationLocales)[number],
  field: "name" | "slug" | "description",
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

export function CategoryCreateForm({ returnTo }: { returnTo: string }) {
  const [values, setValues] = useState<CategoryFormValues>(() => emptyCategoryFormValues());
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
    <form
      id={categoryCreateFormId}
      action={saveCategory}
      onChange={markDirty}
      className="space-y-6"
    >
      <input type="hidden" name="returnTo" value={returnTo} />

      <section className="space-y-4 rounded-lg border bg-card p-5">
        <div>
          <h2 className="text-lg font-semibold">基础信息</h2>
          <p className="mt-1 text-sm text-muted-foreground">英文作为当前默认内容字段，其余语言可在下方补充或由 AI 生成。</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-sm">
            <span className="font-medium">英文 / 默认名称 *</span>
            <input name="name" value={values.name} onChange={(event) => setValues((current) => ({ ...current, name: event.target.value }))} placeholder="例如：Physical Products" className="h-10 w-full rounded-md border bg-background px-3" required />
          </label>
          <label className="space-y-2 text-sm">
            <span className="font-medium">English Slug *</span>
            <div className="flex flex-col gap-2 sm:flex-row"><input name="translation_en_slug" value={values.slug} onChange={(event) => setValues((current) => ({ ...current, slug: event.target.value }))} placeholder="physical-products" className="h-10 min-w-0 flex-1 rounded-md border bg-background px-3 font-mono" required dir="ltr" /><Button type="button" variant="outline" onClick={() => { setValues((current) => ({ ...current, slug: normalizeCategoryLocalizedSlug(current.name) })); markDirty(); }}>根据名称生成</Button></div>
          </label>
          <label className="space-y-2 text-sm md:col-span-2">
            <span className="font-medium">英文 / 默认描述</span>
            <textarea name="description" value={values.description} onChange={(event) => setValues((current) => ({ ...current, description: event.target.value }))} placeholder="简要说明该分类包含的产品。" className="min-h-24 w-full rounded-md border bg-background px-3 py-2" />
          </label>
        </div>
      </section>

      <section className="space-y-4 rounded-lg border bg-card p-5">
        <div>
          <h2 className="text-lg font-semibold">AI 多语言生成</h2>
          <p className="mt-1 text-sm text-muted-foreground">AI 只会应用到当前表单，确认内容后仍需保存分类。</p>
        </div>
        <CategoryAiLocalizationPanel
          mode="create"
          values={values}
          defaultSourceLocale="zh"
          onApply={applyDraft}
          submitFormId={categoryCreateFormId}
          submitButtonLabel="保存分类"
        />
      </section>

      <section className="space-y-4 rounded-lg border bg-card p-5">
        <div>
          <h2 className="text-lg font-semibold">多语言内容</h2>
          <p className="mt-1 text-sm text-muted-foreground">补充中文、西班牙语、法语、俄语和阿拉伯语名称、Slug 与描述。</p>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {categoryTranslationLocales.map((locale) => (
            <fieldset key={locale} className="grid gap-3 rounded-md border bg-background p-4">
              <legend className="px-1 text-sm font-medium">{categoryLocaleLabels[locale]}</legend>
              <input name={`translation_${locale}_name`} value={values.translations[locale].name} onChange={(event) => setValues((current) => updateTranslation(current, locale, "name", event.target.value))} placeholder={`${categoryLocaleLabels[locale]}名称`} className="h-10 rounded-md border bg-background px-3" />
              <div className="flex flex-col gap-2 sm:flex-row"><input name={`translation_${locale}_slug`} value={values.translations[locale].slug} onChange={(event) => setValues((current) => updateTranslation(current, locale, "slug", event.target.value))} placeholder={`${locale}-category-slug`} className="h-10 min-w-0 flex-1 rounded-md border bg-background px-3 font-mono" dir="ltr" /><Button type="button" variant="outline" onClick={() => { setValues((current) => updateTranslation(current, locale, "slug", normalizeCategoryLocalizedSlug(current.translations[locale].name))); markDirty(); }}>根据名称生成</Button></div>
              <textarea name={`translation_${locale}_description`} value={values.translations[locale].description} onChange={(event) => setValues((current) => updateTranslation(current, locale, "description", event.target.value))} placeholder={`${categoryLocaleLabels[locale]}描述`} className="min-h-20 rounded-md border bg-background px-3 py-2" />
            </fieldset>
          ))}
        </div>
      </section>

      <section className="space-y-4 rounded-lg border bg-card p-5">
        <div><h2 className="text-lg font-semibold">SEO 设置</h2><p className="mt-1 text-sm text-muted-foreground">按语言编辑分类页搜索结果信息。</p></div>
        <CategorySeoFields values={values} onChange={(updater) => { setValues((current) => updater(current)); markDirty(); }} submitFormId={categoryCreateFormId} submitButtonLabel="保存分类" />
      </section>

      <section className="space-y-4 rounded-lg border bg-card p-5">
        <div>
          <h2 className="text-lg font-semibold">分类状态与排序</h2>
          <p className="mt-1 text-sm text-muted-foreground">保存后也可以在分类列表使用上移、下移快速调整顺序。</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-sm"><span className="font-medium">排序值</span><input name="sortOrder" type="number" defaultValue="0" className="h-10 w-full rounded-md border bg-background px-3" /></label>
          <label className="space-y-2 text-sm"><span className="font-medium">状态</span><select name="status" defaultValue="active" className="h-10 w-full rounded-md border bg-background px-3"><option value="active">已启用</option><option value="disabled">已停用</option></select></label>
        </div>
      </section>

      <div className="flex justify-end"><Button type="submit">保存分类</Button></div>
    </form>
  );
}
