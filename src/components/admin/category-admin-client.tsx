"use client";

import { Fragment, useMemo, useState } from "react";
import { CategoryCreateForm } from "@/components/admin/category-create-form";
import { CategoryEditForm } from "@/components/admin/category-edit-form";
import { Button } from "@/components/ui/button";
import { deleteCategory, toggleCategoryStatus } from "@/lib/admin/catalog-actions";
import { getCategorySeoStatus } from "@/lib/category-seo";
import { routing, type Locale } from "@/i18n/routing";

export type AdminCategoryListItem = {
  id: string;
  slug: string;
  sortOrder: number;
  isActive: boolean;
  metadata: unknown;
  translations: Array<{ name: string; description: string | null; locale: string }>;
  productsCount: number;
};

const localeLabels: Record<Locale, string> = {
  zh: "中文",
  en: "English",
  es: "Español",
  fr: "Français",
  ru: "Русский",
  ar: "العربية"
};

function preferredTranslation(category: AdminCategoryListItem) {
  return (
    category.translations.find((item) => item.locale === "en") ??
    category.translations.find((item) => item.locale === "zh") ??
    category.translations[0]
  );
}

function categoryLanguageStatus(translations: AdminCategoryListItem["translations"]) {
  const byLocale = new Map(translations.map((item) => [item.locale, item]));
  const nameLocales = routing.locales.filter((locale) => byLocale.get(locale)?.name.trim());
  const descriptionLocales = routing.locales.filter((locale) => byLocale.get(locale)?.description?.trim());
  const missingNameLocales = routing.locales.filter((locale) => !byLocale.get(locale)?.name.trim());
  const missingDescriptionLocales = routing.locales.filter((locale) => !byLocale.get(locale)?.description?.trim());

  return {
    nameCompleted: nameLocales.length,
    descriptionCompleted: descriptionLocales.length,
    missingNameLocales,
    missingDescriptionLocales,
    isNameComplete: missingNameLocales.length === 0
  };
}

function categorySeoStatus(metadata: unknown) {
  const status = getCategorySeoStatus(metadata);
  if (status === "complete") {
    return {
      label: "SEO 完整",
      className: "text-emerald-700"
    };
  }
  if (status === "partial") {
    return {
      label: "SEO 待完善",
      className: "text-amber-700"
    };
  }

  return {
    label: "SEO 未设置",
    className: "text-muted-foreground"
  };
}

function overviewItems(stats: {
  total: number;
  active: number;
  disabled: number;
  languageComplete: number;
  languageIncomplete: number;
  productTotal: number;
}) {
  return [
    { label: "全部分类", value: stats.total },
    { label: "启用", value: stats.active },
    { label: "停用", value: stats.disabled },
    { label: "语言完整", value: stats.languageComplete },
    { label: "需要补全", value: stats.languageIncomplete },
    { label: "关联产品", value: stats.productTotal }
  ];
}

function CategoryDeleteForm({
  categoryId,
  categoryLabel,
  productCount
}: {
  categoryId: string;
  categoryLabel: string;
  productCount: number;
}) {
  function confirmDelete() {
    if (productCount > 0) {
      return window.confirm(
        `该分类下已有 ${productCount} 个产品。删除分类不会删除产品，但这些产品会变为未分类。\n\n如果该分类页已被搜索引擎收录，删除后对应分类页可能无法访问。\n\n确认删除分类「${categoryLabel}」？`
      );
    }

    return window.confirm(`确定删除分类「${categoryLabel}」吗？此操作不可撤销。`);
  }

  return (
    <form
      action={deleteCategory}
      onSubmit={(event) => {
        if (!confirmDelete()) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="id" value={categoryId} />
      <Button
        type="submit"
        variant="destructive"
        size="sm"
        title={productCount > 0 ? "已有产品，删除后产品变为未分类" : "删除分类"}
      >
        刪除分類
      </Button>
    </form>
  );
}

export function CategoryAdminClient({ categories }: { categories: AdminCategoryListItem[] }) {
  const [createOpen, setCreateOpen] = useState(false);
  const [expandedCategoryId, setExpandedCategoryId] = useState<string | null>(null);
  const rows = useMemo(
    () => categories.map((category) => ({
      category,
      translation: preferredTranslation(category),
      language: categoryLanguageStatus(category.translations),
      seo: categorySeoStatus(category.metadata)
    })),
    [categories]
  );
  const stats = useMemo(() => ({
    total: categories.length,
    active: categories.filter((category) => category.isActive).length,
    disabled: categories.filter((category) => !category.isActive).length,
    languageComplete: rows.filter((row) => row.language.isNameComplete).length,
    languageIncomplete: rows.filter((row) => !row.language.isNameComplete).length,
    productTotal: categories.reduce((total, category) => total + category.productsCount, 0)
  }), [categories, rows]);

  function openCreateForm() {
    setCreateOpen(true);
    window.requestAnimationFrame(() => {
      document.getElementById("new-category")?.scrollIntoView({ block: "start", behavior: "smooth" });
      window.setTimeout(() => {
        document.querySelector<HTMLInputElement>("[data-category-ai-source-name]")?.focus();
      }, 250);
    });
  }

  return (
    <>
      <section className="rounded-md border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">分类概览</h2>
            <p className="mt-1 text-sm text-muted-foreground">先查看现有分类状态，再按需编辑、AI 补全或新增分类。</p>
          </div>
          <Button type="button" variant="outline" onClick={openCreateForm}>
            新增分类 / AI 生成
          </Button>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          {overviewItems(stats).map((item) => (
            <div key={item.label} className="rounded-md border bg-muted/20 p-4">
              <p className="text-xs text-muted-foreground">{item.label}</p>
              <p className="mt-2 text-2xl font-semibold">{item.value}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">分類列表</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            查看分类状态、产品数量和多语言完成度。已有分类可展开编辑，也可以用 AI 补全缺失语言。
          </p>
        </div>
        {categories.length === 0 ? (
          <p className="rounded-md border p-5 text-sm text-muted-foreground">暫無記錄</p>
        ) : (
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full min-w-[1320px] text-left text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-3 py-2 font-medium">分類</th>
                  <th className="px-3 py-2 font-medium">Slug</th>
                  <th className="px-3 py-2 font-medium">產品數</th>
                  <th className="px-3 py-2 font-medium">語言</th>
                  <th className="px-3 py-2 font-medium">SEO</th>
                  <th className="px-3 py-2 font-medium">狀態</th>
                  <th className="px-3 py-2 font-medium">排序</th>
                  <th className="px-3 py-2 font-medium">操作</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ category, translation, language, seo }) => {
                  const isExpanded = expandedCategoryId === category.id;
                  const categoryLabel = translation?.name ?? category.slug;
                  const editFormId = `category-edit-form-${category.id}`;

                  return (
                    <Fragment key={category.id}>
                      <tr className="border-t align-top">
                        <td className="max-w-[320px] px-3 py-3">
                          <p className="font-medium">{categoryLabel}</p>
                          <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">
                            {translation?.description || "暂无描述"}
                          </p>
                        </td>
                        <td className="px-3 py-3">
                          <code className="rounded bg-muted px-2 py-1 text-xs">{category.slug}</code>
                        </td>
                        <td className="px-3 py-3">
                          {category.productsCount > 0 ? `产品：${category.productsCount}` : <span className="text-muted-foreground">暂无产品</span>}
                        </td>
                        <td className="px-3 py-3">
                          <div className={language.isNameComplete ? "text-emerald-700" : "text-amber-700"}>
                            名称 {language.nameCompleted}/{routing.locales.length}
                            {language.isNameComplete ? " 完整" : ""}
                          </div>
                          {language.missingNameLocales.length ? (
                            <p className="mt-1 text-xs text-muted-foreground">
                              缺 {language.missingNameLocales.map((locale) => localeLabels[locale]).join(" / ")}
                            </p>
                          ) : null}
                          <p className="mt-1 text-xs text-muted-foreground">
                            描述 {language.descriptionCompleted}/{routing.locales.length}
                            {language.missingDescriptionLocales.length ? `，缺 ${language.missingDescriptionLocales.length}` : ""}
                          </p>
                        </td>
                        <td className="px-3 py-3">
                          <span className={`text-sm font-medium ${seo.className}`}>{seo.label}</span>
                        </td>
                        <td className="px-3 py-3">
                          <span className={category.isActive ? "rounded-full bg-emerald-100 px-2 py-1 text-xs font-medium text-emerald-700" : "rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700"}>
                            {category.isActive ? "啟用" : "停用"}
                          </span>
                        </td>
                        <td className="px-3 py-3">{category.sortOrder}</td>
                        <td className="min-w-[360px] px-3 py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              type="button"
                              variant={isExpanded ? "secondary" : "outline"}
                              size="sm"
                              onClick={() => setExpandedCategoryId(isExpanded ? null : category.id)}
                            >
                              {isExpanded ? "收起编辑" : "编辑 / AI 补全"}
                            </Button>
                            <form action={toggleCategoryStatus}>
                              <input type="hidden" name="id" value={category.id} />
                              <input type="hidden" name="isActive" value={String(!category.isActive)} />
                              <Button type="submit" variant="outline" size="sm">
                                {category.isActive ? "停用分類" : "啟用分類"}
                              </Button>
                            </form>
                            <CategoryDeleteForm categoryId={category.id} categoryLabel={categoryLabel} productCount={category.productsCount} />
                          </div>
                          {category.productsCount > 0 ? (
                            <p className="mt-2 text-xs text-muted-foreground">删除后产品会保留，并变为未分类。</p>
                          ) : null}
                        </td>
                      </tr>
                      {isExpanded ? (
                        <tr className="border-t bg-muted/20">
                          <td colSpan={8} className="p-0">
                            <div className="space-y-3 p-4">
                              <div>
                                <h3 className="text-base font-semibold">编辑分类：{categoryLabel}</h3>
                                <p className="mt-1 text-sm text-muted-foreground">
                                  修改分类基础信息、多语言内容，或使用 AI 补全缺失语言。AI 只填表，不会自动保存。
                                </p>
                              </div>
                              <div>
                                <Button type="submit" form={editFormId} size="sm">
                                  保存当前分类
                                </Button>
                              </div>
                              <CategoryEditForm
                                category={{
                                  id: category.id,
                                  slug: category.slug,
                                  sortOrder: category.sortOrder,
                                  isActive: category.isActive,
                                  metadata: category.metadata,
                                  translations: category.translations
                                }}
                                formId={editFormId}
                              />
                            </div>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <CategoryCreateForm open={createOpen} onOpenChange={setCreateOpen} />
    </>
  );
}
