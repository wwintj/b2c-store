import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { TaxonomyTranslationFields } from "@/components/admin/blog/taxonomy-translation-fields";
import { Button } from "@/components/ui/button";
import { moveBlogCategory, saveBlogCategory, toggleBlogCategoryStatus } from "@/lib/admin/blog-actions";
import { blogCategoryStatusLabels, getBlogCategories } from "@/lib/blog";
import { getBlogSettings } from "@/lib/blog-settings";
import { getBlogEditorLocaleOrder } from "@/lib/blog-settings-types";

export default async function AdminBlogCategoriesPage({ searchParams }: { searchParams: Promise<{ edit?: string; saved?: string; notice?: string; error?: string; q?: string; status?: string }> }) {
  const query = await searchParams;
  const settings = await getBlogSettings();
  const editorLocale = settings.editing.defaultEditorLocale;
  const localeOrder = getBlogEditorLocaleOrder(editorLocale);
  const allCategories = await getBlogCategories(editorLocale);
  const keyword = query.q?.trim().toLowerCase() || "";
  const status = query.status === "active" || query.status === "hidden" ? query.status : "all";
  const categories = allCategories.filter((category) => (status === "all" || category.status === status) && (!keyword || category.translations.some((item) => item.name.toLowerCase().includes(keyword) || item.slug.toLowerCase().includes(keyword))));
  const editing = allCategories.find((item) => item.id === query.edit);
  return (
    <AdminShell title="分类目录" description="管理多语言文章分类、可见状态与排序。" callbackUrl="/admin/blog/categories">
      <div className="grid gap-6 xl:grid-cols-[minmax(340px,440px)_minmax(0,1fr)] xl:items-start">
        <section className="order-2 space-y-4">
          {query.saved ? <div className="rounded-md border border-emerald-300 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">分类已成功保存。</div> : null}
          {query.notice ? <div className="rounded-md border border-emerald-300 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">{query.notice === "reordered" ? "分类排序已更新。" : query.notice === "active" ? "分类已启用。" : "分类已隐藏。"}</div> : null}
          <form action="/admin/blog/categories" className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_130px_auto]"><input name="q" defaultValue={query.q || ""} placeholder="搜索分类名称或 slug" className="h-10 w-full rounded-md border bg-background px-3" /><select name="status" defaultValue={status} className="h-10 rounded-md border bg-background px-3"><option value="all">全部状态</option><option value="active">启用</option><option value="hidden">隐藏</option></select><Button type="submit" variant="outline">筛选</Button></form>
          {categories.length === 0 ? <p className="rounded-md border bg-muted/20 p-5 text-sm text-muted-foreground">{keyword || status !== "all" ? "没有符合当前筛选条件的分类。" : "目前还没有博客分类，可以使用左侧表单新增。"}</p> : categories.map((category) => {
            const completed = localeOrder.filter((locale) => category.translations.some((item) => item.locale === locale && item.name && item.slug));
            const seoComplete = Boolean(category.translation?.seoTitle && category.translation.metaDescription);
            const allIndex = allCategories.findIndex((item) => item.id === category.id);
            return (
            <article key={category.id} className="flex flex-col justify-between gap-4 rounded-md border bg-card p-4 md:flex-row md:items-center">
              <div><h2 className="font-semibold">{category.translation?.name || "未命名分类"}</h2><p className="mt-1 font-mono text-xs text-muted-foreground">{category.translation?.slug || "—"}</p><p className="mt-1 text-xs text-muted-foreground">{blogCategoryStatusLabels[category.status as keyof typeof blogCategoryStatusLabels] || category.status} · {category._count.posts} 篇文章 · 排序 {category.sortOrder}</p><p className="mt-2 text-xs text-muted-foreground">语言：{localeOrder.map((locale) => `${locale}${completed.includes(locale) ? " ✓" : " -"}`).join("  ")} · {seoComplete ? "SEO 完整" : "SEO 待完善"}</p></div>
              <div className="flex flex-wrap items-center gap-2">
                <form action={toggleBlogCategoryStatus}><input type="hidden" name="id" value={category.id} /><Button type="submit" size="sm" variant="outline">{category.status === "active" ? "隐藏" : "启用"}</Button></form>
                <form action={moveBlogCategory}><input type="hidden" name="id" value={category.id} /><input type="hidden" name="direction" value="up" /><Button type="submit" size="sm" variant="outline" disabled={allIndex === 0}>上移</Button></form>
                <form action={moveBlogCategory}><input type="hidden" name="id" value={category.id} /><input type="hidden" name="direction" value="down" /><Button type="submit" size="sm" variant="outline" disabled={allIndex === allCategories.length - 1}>下移</Button></form>
                <Button asChild size="sm" variant="outline"><Link href={`/admin/blog/categories?edit=${category.id}`}>编辑</Link></Button>
              </div>
            </article>
          );})}
        </section>

        <form action={saveBlogCategory} className="order-1 space-y-4 rounded-md border bg-card p-5 xl:sticky xl:top-6 xl:self-start">
          <div><h2 className="text-lg font-semibold">{editing ? "编辑分类" : "新增分类"}</h2><p className="mt-1 text-sm text-muted-foreground">至少完整填写一种语言。</p></div>
          {editing ? <input type="hidden" name="id" value={editing.id} /> : null}
          {query.error ? <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{query.error === "slug_exists" ? "同一语言的分类 slug 已存在。" : query.error === "not_found" ? "分类不存在或已经被移除。" : "请完整填写至少一种语言的名称与 slug。"}</div> : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-sm"><span className="font-medium">状态</span><select name="status" defaultValue={editing?.status || "active"} className="h-10 w-full rounded-md border bg-background px-3"><option value="active">启用</option><option value="hidden">隐藏</option></select></label>
            <label className="space-y-1 text-sm"><span className="font-medium">排序</span><input type="number" name="sortOrder" defaultValue={editing?.sortOrder ?? allCategories.length} className="h-10 w-full rounded-md border bg-background px-3" /></label>
          </div>
          <TaxonomyTranslationFields translations={editing?.translations || []} entityLabel="分类" defaultEditorLocale={editorLocale} />
          <div className="flex gap-2"><Button type="submit" className="flex-1">保存分类</Button>{editing ? <Button asChild type="button" variant="outline"><Link href="/admin/blog/categories">取消</Link></Button> : null}</div>
        </form>
      </div>
    </AdminShell>
  );
}
