"use client";

import { useState } from "react";
import { saveCategory } from "@/lib/admin/catalog-actions";
import type { CategoryLocalizationDraft } from "@/lib/ai/deepseek-category-localization";
import { getCategorySeoMetadata } from "@/lib/category-seo";
import { CategorySeoFields } from "@/components/admin/category-seo-fields";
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

type CategoryEditFormCategory = {
  id: string;
  slug: string;
  sortOrder: number;
  isActive: boolean;
  metadata: unknown;
  translations: Array<{
    locale: string;
    name: string;
    description: string | null;
  }>;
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
      [locale]: {
        ...values.translations[locale],
        [field]: value
      }
    }
  };
}

export function CategoryEditForm({ category, formId }: { category: CategoryEditFormCategory; formId: string }) {
  const [values, setValues] = useState<CategoryFormValues>(() => buildInitialValues(category));
  const [sortOrder, setSortOrder] = useState(String(category.sortOrder));
  const [status, setStatus] = useState(category.isActive ? "active" : "disabled");
  const [defaultSourceLocale] = useState(() => pickDefaultCategorySourceLocale(values));

  function applyDraft(draft: CategoryLocalizationDraft, options: { overwriteExisting: boolean; overwriteSlug: boolean }) {
    setValues((current) => applyCategoryLocalizationDraft(current, draft, options));
  }

  return (
    <form id={formId} action={saveCategory} className="mt-3 grid gap-4 rounded-md bg-muted/30 p-4">
      <input type="hidden" name="id" value={category.id} />
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-background p-3">
        <p className="text-sm text-muted-foreground">AI 应用后不会自动保存；确认字段无误后可直接保存当前分类。</p>
        <Button type="submit" form={formId} size="sm">
          保存当前分类
        </Button>
      </div>
      <CategoryAiLocalizationPanel
        mode="edit"
        values={values}
        defaultSourceLocale={defaultSourceLocale}
        onApply={applyDraft}
        submitFormId={formId}
        submitButtonLabel="保存当前分类"
      />
      <div className="grid gap-3 md:grid-cols-2">
        <label className="space-y-2 text-sm">
          <span className="font-medium">英文 / 預設名稱 *</span>
          <input
            name="name"
            value={values.name}
            onChange={(event) => setValues((current) => ({ ...current, name: event.target.value }))}
            className="h-9 w-full rounded-md border bg-background px-2"
            required
          />
        </label>
        <label className="space-y-2 text-sm">
          <span className="font-medium">Slug *</span>
          <input
            name="slug"
            value={values.slug}
            onChange={(event) => setValues((current) => ({ ...current, slug: event.target.value }))}
            className="h-9 w-full rounded-md border bg-background px-2 font-mono"
            required
          />
          <span className="block text-xs text-amber-700">已有分类的 slug 可能影响前台链接和 SEO，除非确认需要，否则不要随意修改。</span>
        </label>
      </div>
      <label className="space-y-2 text-sm">
        <span className="font-medium">英文 / 預設描述</span>
        <textarea
          name="description"
          value={values.description}
          onChange={(event) => setValues((current) => ({ ...current, description: event.target.value }))}
          className="min-h-20 w-full rounded-md border bg-background px-2 py-2"
        />
      </label>
      <div className="space-y-3 rounded-md border bg-background p-3">
        <h4 className="text-sm font-semibold">多語言內容</h4>
        <div className="grid gap-3 lg:grid-cols-2">
          {categoryTranslationLocales.map((locale) => (
            <fieldset key={locale} className="grid gap-2 rounded-md border p-3">
              <legend className="px-1 text-xs font-medium">{categoryLocaleLabels[locale]}</legend>
              <input
                name={`translation_${locale}_name`}
                value={values.translations[locale].name}
                onChange={(event) => setValues((current) => updateTranslation(current, locale, "name", event.target.value))}
                placeholder={`${categoryLocaleLabels[locale]}名稱`}
                className="h-9 rounded-md border bg-background px-2"
              />
              <textarea
                name={`translation_${locale}_description`}
                value={values.translations[locale].description}
                onChange={(event) => setValues((current) => updateTranslation(current, locale, "description", event.target.value))}
                placeholder={`${categoryLocaleLabels[locale]}描述`}
                className="min-h-16 rounded-md border bg-background px-2 py-2"
              />
            </fieldset>
          ))}
        </div>
      </div>
      <CategorySeoFields
        values={values}
        onChange={(updater) => setValues((current) => updater(current))}
        submitFormId={formId}
        submitButtonLabel="保存当前分类"
      />
      <div className="grid gap-3 md:grid-cols-2">
        <input
          name="sortOrder"
          type="number"
          value={sortOrder}
          onChange={(event) => setSortOrder(event.target.value)}
          className="h-9 rounded-md border bg-background px-2"
        />
        <select
          name="status"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          className="h-9 rounded-md border bg-background px-2"
        >
          <option value="active">啟用</option>
          <option value="disabled">停用</option>
        </select>
      </div>
      <div>
        <Button type="submit" size="sm">儲存分類</Button>
      </div>
    </form>
  );
}
