import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { AdminToast } from "@/components/admin/admin-toast";
import { CategoryCreateForm } from "@/components/admin/category-create-form";
import { CategoryEditForm } from "@/components/admin/category-edit-form";
import { Button } from "@/components/ui/button";
import {
  deleteCategory,
  toggleCategoryStatus
} from "@/lib/admin/catalog-actions";
import { routing, type Locale } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";

const errorMessages: Record<string, string> = {
  missing_required_fields: "請填寫名稱和 slug。",
  slug_exists: "slug 已存在，請更換一個。",
  category_has_products: "該分類下已有產品，不能刪除。"
};

const savedMessages: Record<string, string> = {
  category_created: "分類已建立。",
  category_saved: "分類已保存。",
  category_deleted: "分類已刪除。",
  category_enabled: "分類已啟用。",
  category_disabled: "分類已停用。"
};

const localeLabels: Record<Locale, string> = {
  zh: "中文",
  en: "English",
  es: "Español",
  fr: "Français",
  ru: "Русский",
  ar: "العربية"
};

type CategoryRow = {
  id: string;
  slug: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  translations: Array<{ name: string; description: string | null; locale: string }>;
  _count: { products: number };
};

function preferredTranslation(category: CategoryRow) {
  return (
    category.translations.find((item) => item.locale === "en") ??
    category.translations.find((item) => item.locale === "zh") ??
    category.translations[0]
  );
}

function categoryLanguageStatus(translations: CategoryRow["translations"]) {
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

export default async function AdminCategoriesPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  noStore();

  const { error, saved } = await searchParams;
  const categories = await prisma.category.findMany({
    include: {
      translations: true,
      _count: {
        select: {
          products: true
        }
      }
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }]
  });

  const rows = categories.map((category) => ({
    category,
    translation: preferredTranslation(category),
    language: categoryLanguageStatus(category.translations)
  }));
  const stats = {
    total: categories.length,
    active: categories.filter((category) => category.isActive).length,
    disabled: categories.filter((category) => !category.isActive).length,
    languageComplete: rows.filter((row) => row.language.isNameComplete).length,
    languageIncomplete: rows.filter((row) => !row.language.isNameComplete).length,
    productTotal: categories.reduce((total, category) => total + category._count.products, 0)
  };

  return (
    <AdminShell title="分類管理" description="管理产品分类、语言内容和启用状态。分类用于前台产品筛选和产品列表展示。">
      <div className="space-y-8">
        {error ? (
          <div className="rounded-md border bg-muted p-3 text-sm text-muted-foreground">
            {errorMessages[error] ?? "操作失敗，請稍後再試。"}
          </div>
        ) : null}
        <AdminToast
          type={error ? "error" : "success"}
          message={error ? errorMessages[error] ?? "操作失敗，請稍後再試。" : saved ? savedMessages[saved] : undefined}
        />

        <section className="rounded-md border bg-card p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold">分类概览</h2>
              <p className="mt-1 text-sm text-muted-foreground">先查看现有分类状态，再按需编辑、AI 补全或新增分类。</p>
            </div>
            <Button asChild variant="outline">
              <a href="#new-category">新增分类 / AI 生成</a>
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
                    <th className="px-3 py-2 font-medium">狀態</th>
                    <th className="px-3 py-2 font-medium">排序</th>
                    <th className="px-3 py-2 font-medium">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ category, translation, language }) => {
                    const productsCount = category._count.products;

                    return (
                      <tr key={category.id} className="border-t align-top">
                        <td className="max-w-[320px] px-3 py-3">
                          <p className="font-medium">{translation?.name ?? category.slug}</p>
                          <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">
                            {translation?.description || "暂无描述"}
                          </p>
                        </td>
                        <td className="px-3 py-3">
                          <code className="rounded bg-muted px-2 py-1 text-xs">{category.slug}</code>
                        </td>
                        <td className="px-3 py-3">
                          {productsCount > 0 ? `产品：${productsCount}` : <span className="text-muted-foreground">暂无产品</span>}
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
                          <span className={category.isActive ? "rounded-full bg-emerald-100 px-2 py-1 text-xs font-medium text-emerald-700" : "rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700"}>
                            {category.isActive ? "啟用" : "停用"}
                          </span>
                        </td>
                        <td className="px-3 py-3">{category.sortOrder}</td>
                        <td className="min-w-[560px] space-y-3 px-3 py-3">
                          <details>
                            <summary className="cursor-pointer rounded-md border px-3 py-2 text-primary hover:bg-muted">
                              編輯 / AI 補全
                            </summary>
                            <CategoryEditForm
                              category={{
                                id: category.id,
                                slug: category.slug,
                                sortOrder: category.sortOrder,
                                isActive: category.isActive,
                                translations: category.translations
                              }}
                            />
                          </details>
                          <div className="flex flex-wrap items-center gap-2">
                            <form action={toggleCategoryStatus}>
                              <input type="hidden" name="id" value={category.id} />
                              <input type="hidden" name="isActive" value={String(!category.isActive)} />
                              <Button type="submit" variant="outline" size="sm">
                                {category.isActive ? "停用分類" : "啟用分類"}
                              </Button>
                            </form>
                            <form action={deleteCategory}>
                              <input type="hidden" name="id" value={category.id} />
                              <Button
                                type="submit"
                                variant="destructive"
                                size="sm"
                                disabled={productsCount > 0}
                                title={productsCount > 0 ? "已有产品，不能删除" : "可删除"}
                              >
                                刪除
                              </Button>
                            </form>
                            {productsCount > 0 ? <span className="text-xs text-muted-foreground">已有产品，不能删除</span> : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <CategoryCreateForm />
      </div>
    </AdminShell>
  );
}
