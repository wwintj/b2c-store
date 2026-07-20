import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { AdminToast } from "@/components/admin/admin-toast";
import { CategoryCreateForm, categoryCreateFormId } from "@/components/admin/category-create-form";
import { Button } from "@/components/ui/button";
import { safeAdminCategoriesReturnTo } from "@/lib/admin/admin-category-list";
import { categorySlugErrorMessage } from "@/lib/admin/category-slug-save";

const errorMessages: Record<string, string> = {
  missing_required_fields: "请填写名称和 Slug。",
  slug_exists: "Slug 已存在，请更换后重试。"
};

export default async function AdminNewCategoryPage({
  searchParams
}: {
  searchParams: Promise<{ returnTo?: string; error?: string }>;
}) {
  const params = await searchParams;
  const returnTo = safeAdminCategoriesReturnTo(params.returnTo);
  const errorMessage = params.error
    ? (errorMessages[params.error] ?? categorySlugErrorMessage(params.error)) || "保存失败，请稍后再试。"
    : undefined;

  return (
    <AdminShell title="新增产品分类" description="填写分类基础信息、多语言内容和 SEO 设置。" callbackUrl="/admin/categories/new">
      <AdminToast type="error" message={errorMessage} clearQueryParams={["error"]} />
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/30 p-4">
          <Button asChild variant="outline"><Link href={returnTo}>返回分类列表</Link></Button>
          <Button type="submit" form={categoryCreateFormId}>保存分类</Button>
        </div>
        <CategoryCreateForm returnTo={returnTo} />
      </div>
    </AdminShell>
  );
}
