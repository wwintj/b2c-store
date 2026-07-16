import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { AdminToast } from "@/components/admin/admin-toast";
import { CategoryAdminClient } from "@/components/admin/category-admin-client";
import { prisma } from "@/lib/prisma";

const errorMessages: Record<string, string> = {
  missing_required_fields: "請填寫名稱和 slug。",
  slug_exists: "slug 已存在，請更換一個。",
  category_not_found: "分類不存在或已被刪除。"
};

const savedMessages: Record<string, string> = {
  category_created: "分類已建立。",
  category_saved: "分類已保存。",
  category_deleted: "分類已刪除，原分類下產品已變為未分類。",
  category_enabled: "分類已啟用。",
  category_disabled: "分類已停用。"
};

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

        <CategoryAdminClient
          categories={categories.map((category) => ({
            id: category.id,
            slug: category.slug,
            sortOrder: category.sortOrder,
            isActive: category.isActive,
            metadata: category.metadata,
            productsCount: category._count.products,
            translations: category.translations.map((translation) => ({
              locale: translation.locale,
              name: translation.name,
              description: translation.description
            }))
          }))}
        />
      </div>
    </AdminShell>
  );
}
