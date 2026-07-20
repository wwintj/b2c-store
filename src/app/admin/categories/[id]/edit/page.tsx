import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { AdminToast } from "@/components/admin/admin-toast";
import { CategoryDeleteDialog } from "@/components/admin/category-delete-dialog";
import { CategoryEditForm } from "@/components/admin/category-edit-form";
import { Button } from "@/components/ui/button";
import { safeAdminCategoriesReturnTo } from "@/lib/admin/admin-category-list";
import { categorySlugErrorMessage } from "@/lib/admin/category-slug-save";
import { localePathFor } from "@/i18n/locale-detection";
import { prisma } from "@/lib/prisma";
import { getSiteLanguageSettings } from "@/lib/settings/site-language-settings";
import { categoryLocalizedPath } from "@/lib/category-localized-slug";

const errorMessages: Record<string, string> = {
  missing_required_fields: "请填写名称和 Slug。",
  slug_exists: "Slug 已存在，请更换后重试。",
  category_not_found: "分类不存在或已被删除。"
};

const savedMessages: Record<string, string> = {
  category_created: "分类已创建。",
  category_saved: "分类已保存。",
  category_enabled: "分类已启用。",
  category_disabled: "分类已停用。"
};

export default async function AdminEditCategoryPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ returnTo?: string; error?: string; saved?: string }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const returnTo = safeAdminCategoriesReturnTo(query.returnTo);
  const [category, languageSettings] = await Promise.all([
    prisma.category.findUnique({
      where: { id },
      select: {
        id: true,
        slug: true,
        sortOrder: true,
        isActive: true,
        metadata: true,
        translations: { select: { locale: true, name: true, slug: true, description: true } },
        _count: { select: { products: true } }
      }
    }),
    getSiteLanguageSettings()
  ]);

  if (!category) {
    return (
      <AdminShell title="编辑产品分类" description="分类不存在或已被删除。" callbackUrl={returnTo}>
        <div className="rounded-lg border border-dashed p-8 text-center">
          <p className="text-sm text-muted-foreground">无法读取该分类，它可能已经被其他管理员删除。</p>
          <Button asChild className="mt-4"><Link href={returnTo}>返回分类列表</Link></Button>
        </div>
      </AdminShell>
    );
  }

  const preferred = category.translations.find((item) => item.locale === languageSettings.defaultLocale)
    ?? category.translations.find((item) => item.locale === "zh")
    ?? category.translations.find((item) => item.locale === "en")
    ?? category.translations[0];
  const categoryName = preferred?.name || category.slug;
  const publicTranslation = category.translations.find((item) => item.locale === languageSettings.defaultLocale)
    ?? category.translations.find((item) => item.locale === "en")
    ?? category.translations[0];
  const publicHref = localePathFor(
    categoryLocalizedPath(publicTranslation?.slug || category.slug),
    languageSettings.defaultLocale
  );
  const errorMessage = query.error
    ? (errorMessages[query.error] ?? categorySlugErrorMessage(query.error)) || "保存失败，请稍后再试。"
    : undefined;
  const savedMessage = query.saved ? savedMessages[query.saved] : undefined;

  return (
    <AdminShell title="编辑产品分类" description={`${categoryName} · ${category.slug}`} callbackUrl={`/admin/categories/${id}/edit`}>
      <AdminToast type={errorMessage ? "error" : "success"} message={errorMessage ?? savedMessage} clearQueryParams={["error", "saved"]} />
      <div className="space-y-6 pb-24 md:pb-0">
        <CategoryEditForm
          category={{ ...category, productCount: category._count.products }}
          returnTo={returnTo}
          publicHref={publicHref}
          defaultLocale={languageSettings.defaultLocale}
          enabledLocales={languageSettings.enabledLocales}
        />

        <details className="rounded-lg border border-destructive/40 bg-destructive/5">
          <summary className="cursor-pointer list-none p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="text-lg font-semibold text-destructive">危险操作</h2><p className="mt-1 text-sm text-muted-foreground">删除分类后无法恢复。</p></div>
              <span className="rounded-md border border-destructive/30 bg-background px-2.5 py-1 text-xs text-destructive">展开</span>
            </div>
          </summary>
          <div className="border-t border-destructive/20 p-5">
            <p className="text-sm leading-6 text-muted-foreground">该分类下的产品不会被删除，但会变为未分类。</p>
            <div className="mt-4"><CategoryDeleteDialog categoryId={category.id} categoryName={categoryName} productCount={category._count.products} returnTo={returnTo} /></div>
          </div>
        </details>
      </div>
    </AdminShell>
  );
}
