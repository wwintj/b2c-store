import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { AdminToast } from "@/components/admin/admin-toast";
import { CategoryAdminClient } from "@/components/admin/category-admin-client";
import {
  adminCategoriesHref,
  buildAdminCategoryListItems,
  filterAdminCategories,
  normalizeAdminCategoryFilters,
  sortAdminCategories
} from "@/lib/admin/admin-category-list";
import { prisma } from "@/lib/prisma";
import { getSiteLanguageSettings } from "@/lib/settings/site-language-settings";

const errorMessages: Record<string, string> = {
  missing_required_fields: "请填写名称和 Slug。",
  slug_exists: "Slug 已存在，请更换后重试。",
  category_not_found: "分类不存在或已被删除。",
  category_order_unavailable: "当前分类无法继续移动，请刷新页面后重试。",
  category_order_failed: "排序失败，请稍后再试。",
  category_status_failed: "状态更新失败，请稍后再试。",
  category_delete_failed: "删除失败，请稍后再试。"
};

const savedMessages: Record<string, string> = {
  category_created: "分类已创建。",
  category_saved: "分类已保存。",
  category_deleted: "分类已删除，原分类下产品已变为未分类。",
  category_enabled: "分类已启用。",
  category_disabled: "分类已停用。",
  category_order_updated: "分类顺序已更新。"
};

type CategorySearchParams = {
  q?: string;
  status?: string;
  content?: string;
  sort?: string;
  error?: string;
  saved?: string;
};

export default async function AdminCategoriesPage({
  searchParams
}: {
  searchParams: Promise<CategorySearchParams>;
}) {
  noStore();

  const params = await searchParams;
  const filters = normalizeAdminCategoryFilters(params);
  const [categories, languageSettings] = await Promise.all([
    prisma.category.findMany({
      select: {
        id: true,
        slug: true,
        parentId: true,
        sortOrder: true,
        isActive: true,
        metadata: true,
        createdAt: true,
        updatedAt: true,
        translations: {
          select: { locale: true, name: true, description: true }
        },
        _count: { select: { products: true } }
      },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }, { id: "asc" }]
    }),
    getSiteLanguageSettings()
  ]);
  const items = buildAdminCategoryListItems(
    categories.map((category) => ({
      ...category,
      productsCount: category._count.products
    })),
    languageSettings.defaultLocale,
    languageSettings.enabledLocales
  );
  const displayedItems = sortAdminCategories(filterAdminCategories(items, filters), filters.sort);
  const returnTo = adminCategoriesHref(filters);
  const stats = {
    total: items.length,
    active: items.filter((item) => item.isActive).length,
    needsContent: items.filter((item) => !item.contentComplete).length,
    products: items.reduce((total, item) => total + item.productsCount, 0)
  };
  const errorMessage = params.error ? errorMessages[params.error] ?? "操作失败，请稍后再试。" : undefined;
  const savedMessage = params.saved ? savedMessages[params.saved] : undefined;

  return (
    <AdminShell title="产品分类" description="管理分类展示顺序、多语言内容、SEO 和启用状态。">
      <AdminToast
        type={errorMessage ? "error" : "success"}
        message={errorMessage ?? savedMessage}
        clearQueryParams={["error", "saved"]}
      />
      <CategoryAdminClient
        items={displayedItems}
        stats={stats}
        filters={filters}
        returnTo={returnTo}
        totalCategories={items.length}
      />
    </AdminShell>
  );
}
