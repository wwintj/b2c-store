import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import {
  FaqCategoryManager,
  type FaqCategoryEditorRow
} from "@/components/admin/faq-category-manager";
import { FaqSubnav } from "@/components/admin/faq-subnav";
import { Button } from "@/components/ui/button";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { faqCategoryLocalesFromTranslations } from "@/lib/faq-localization";
import { getAdminFaqCategories } from "@/lib/faq";
import { getAiLocalizationSettings } from "@/lib/settings/ai-localization-settings";

export default async function AdminFaqCategoriesPage({
  searchParams
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requireSuperAdmin("/admin/faqs/categories");
  const { q } = await searchParams;
  const [categories, aiSettings] = await Promise.all([
    getAdminFaqCategories(q),
    getAiLocalizationSettings()
  ]);
  const rows: FaqCategoryEditorRow[] = categories.map((category) => ({
    id: category.id,
    slug: category.slug,
    legacyName: category.name,
    legacyDescription: category.description || "",
    sortOrder: category.sortOrder,
    isActive: category.isActive,
    itemCount: category._count.items,
    translations: faqCategoryLocalesFromTranslations(category.translations)
  }));

  return (
    <AdminShell
      title="FAQ 分类"
      description="管理六语言分类名称与描述、内部 Slug、状态和排序。"
      callbackUrl="/admin/faqs/categories"
    >
      <div className="space-y-6">
        <FaqSubnav active="categories" />
        <form action="/admin/faqs/categories" className="flex flex-col gap-3 rounded-xl border bg-card p-5 sm:flex-row">
          <input name="q" defaultValue={q || ""} placeholder="搜索分类名称、描述或 Slug" className="h-10 min-w-0 flex-1 rounded-md border bg-background px-3" />
          <Button type="submit">搜索</Button>
          {q ? <Button asChild type="button" variant="outline"><Link href="/admin/faqs/categories">清除</Link></Button> : null}
        </form>
        <p className="text-sm text-muted-foreground">共 {rows.length} 个分类。数字越小越靠前；删除分类不会删除 FAQ 条目。</p>
        <FaqCategoryManager
          rows={rows}
          aiStatus={{
            enabled: aiSettings.deepseek.enabled,
            hasApiKey: Boolean(aiSettings.deepseek.apiKey),
            model: aiSettings.deepseek.model
          }}
        />
      </div>
    </AdminShell>
  );
}
