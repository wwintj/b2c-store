"use client";

import { useState } from "react";
import { saveCategory } from "@/lib/admin/catalog-actions";
import type { CategoryLocalizationDraft } from "@/lib/ai/deepseek-category-localization";
import { CategorySeoFields } from "@/components/admin/category-seo-fields";
import { Button } from "@/components/ui/button";
import {
  applyCategoryLocalizationDraft,
  CategoryAiLocalizationPanel,
  categoryLocaleLabels,
  categoryTranslationLocales,
  emptyCategoryFormValues,
  type CategoryFormValues
} from "@/components/admin/category-ai-localization-panel";

const categoryCreateFormId = "category-create-form";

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
      [locale]: {
        ...values.translations[locale],
        [field]: value
      }
    }
  };
}

export function CategoryCreateForm({
  open,
  onOpenChange
}: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [values, setValues] = useState<CategoryFormValues>(() => emptyCategoryFormValues());

  function applyDraft(draft: CategoryLocalizationDraft, options: { overwriteExisting: boolean; overwriteSlug: boolean }) {
    setValues((current) => applyCategoryLocalizationDraft(current, draft, options));
  }

  return (
    <section id="new-category" className="rounded-md border bg-card p-5">
      <details open={open} onToggle={(event) => onOpenChange?.(event.currentTarget.open)}>
        <summary className="cursor-pointer list-none">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">新增分類 / AI 生成分類</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                可以手动填写，也可以输入中文分类名称后使用 DeepSeek 生成英文、slug 和多语言内容。AI 只填入表单，不会自动保存。
              </p>
            </div>
            <span className="rounded-md border px-3 py-2 text-sm text-primary">展开新增</span>
          </div>
        </summary>

        <form id={categoryCreateFormId} action={saveCategory} className="mt-5 grid gap-4 md:grid-cols-2">
          <CategoryAiLocalizationPanel
            mode="create"
            values={values}
            defaultSourceLocale="zh"
            onApply={applyDraft}
            submitFormId={categoryCreateFormId}
            submitButtonLabel="保存新分类"
            className="md:col-span-2"
          />
          <input
            name="name"
            value={values.name}
            onChange={(event) => setValues((current) => ({ ...current, name: event.target.value }))}
            placeholder="英文 / 預設名稱"
            className="h-10 rounded-md border bg-background px-3"
            required
          />
          <input
            name="slug"
            value={values.slug}
            onChange={(event) => setValues((current) => ({ ...current, slug: event.target.value }))}
            placeholder="slug"
            className="h-10 rounded-md border bg-background px-3"
            required
          />
          <textarea
            name="description"
            value={values.description}
            onChange={(event) => setValues((current) => ({ ...current, description: event.target.value }))}
            placeholder="英文 / 預設描述"
            className="min-h-24 rounded-md border bg-background px-3 py-2 md:col-span-2"
          />
          <div className="space-y-4 rounded-md border bg-muted/20 p-4 md:col-span-2">
            <h3 className="text-sm font-semibold">多語言名稱與描述</h3>
            {categoryTranslationLocales.map((locale) => (
              <fieldset key={locale} className="grid gap-3 rounded-md border bg-background p-3 md:grid-cols-2">
                <legend className="px-1 text-sm font-medium">{categoryLocaleLabels[locale]}</legend>
                <input
                  name={`translation_${locale}_name`}
                  value={values.translations[locale].name}
                  onChange={(event) => setValues((current) => updateTranslation(current, locale, "name", event.target.value))}
                  placeholder={`${categoryLocaleLabels[locale]}名稱`}
                  className="h-10 rounded-md border bg-background px-3"
                />
                <textarea
                  name={`translation_${locale}_description`}
                  value={values.translations[locale].description}
                  onChange={(event) => setValues((current) => updateTranslation(current, locale, "description", event.target.value))}
                  placeholder={`${categoryLocaleLabels[locale]}描述`}
                  className="min-h-20 rounded-md border bg-background px-3 py-2 md:col-span-2"
                />
              </fieldset>
            ))}
          </div>
          <div className="md:col-span-2">
            <CategorySeoFields
              values={values}
              onChange={(updater) => setValues((current) => updater(current))}
              submitFormId={categoryCreateFormId}
              submitButtonLabel="保存新分类"
            />
          </div>
          <input name="sortOrder" type="number" defaultValue="0" placeholder="排序" className="h-10 rounded-md border bg-background px-3" />
          <select name="status" defaultValue="active" className="h-10 rounded-md border bg-background px-3">
            <option value="active">啟用</option>
            <option value="disabled">停用</option>
          </select>
          <div className="md:col-span-2">
            <Button type="submit">儲存</Button>
          </div>
        </form>
      </details>
    </section>
  );
}
