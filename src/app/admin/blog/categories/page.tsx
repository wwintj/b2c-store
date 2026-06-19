import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { Button } from "@/components/ui/button";
import { routing, type Locale } from "@/i18n/routing";
import { moveBlogCategory, saveBlogCategory } from "@/lib/admin/blog-actions";
import { blogCategoryStatusLabels, getBlogCategories } from "@/lib/blog";

const localeLabels: Record<Locale, string> = { zh: "中文", en: "English", es: "Español", fr: "Français", ru: "Русский", ar: "العربية" };

export default async function AdminBlogCategoriesPage({ searchParams }: { searchParams: Promise<{ edit?: string; saved?: string; error?: string; q?: string }> }) {
  const query = await searchParams;
  const allCategories = await getBlogCategories("zh");
  const keyword = query.q?.trim().toLowerCase() || "";
  const categories = keyword ? allCategories.filter((category) => category.translations.some((item) => item.name.toLowerCase().includes(keyword) || item.slug.toLowerCase().includes(keyword))) : allCategories;
  const editing = allCategories.find((item) => item.id === query.edit);
  const translations = new Map(editing?.translations.map((item) => [item.locale, item]));
  return (
    <AdminShell title="分類目錄" description="管理多語言文章分類、可見狀態與排序。" callbackUrl="/admin/blog/categories">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_480px]">
        <section className="space-y-4">
          {query.saved ? <div className="rounded-md border border-emerald-300 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">分類已成功儲存。</div> : null}
          <form action="/admin/blog/categories" className="flex gap-2"><input name="q" defaultValue={query.q || ""} placeholder="搜尋分類名稱或 slug" className="h-10 flex-1 rounded-md border bg-background px-3" /><Button type="submit" variant="outline">搜尋</Button></form>
          {categories.length === 0 ? <p className="rounded-md border p-5 text-sm text-muted-foreground">暫無博客分類。</p> : categories.map((category, index) => {
            const completed = routing.locales.filter((locale) => category.translations.some((item) => item.locale === locale && item.name && item.slug));
            const seoComplete = Boolean(category.translation?.seoTitle && category.translation.metaDescription);
            return (
            <article key={category.id} className="flex items-center justify-between gap-4 rounded-md border bg-card p-4">
              <div><h2 className="font-semibold">{category.translation?.name || "未命名分類"}</h2><p className="mt-1 font-mono text-xs text-muted-foreground">{category.translation?.slug || "—"}</p><p className="mt-1 text-xs text-muted-foreground">{blogCategoryStatusLabels[category.status as keyof typeof blogCategoryStatusLabels] || category.status} · {category._count.posts} 篇文章 · 排序 {category.sortOrder}</p><p className="mt-2 text-xs text-muted-foreground">語言：{routing.locales.map((locale) => `${locale}${completed.includes(locale) ? " ✓" : " -"}`).join("  ")} · {seoComplete ? "SEO 完整" : "SEO 待完善"}</p></div>
              <div className="flex items-center gap-2">
                <form action={moveBlogCategory}><input type="hidden" name="id" value={category.id} /><input type="hidden" name="direction" value="up" /><Button type="submit" size="sm" variant="outline" disabled={index === 0}>上移</Button></form>
                <form action={moveBlogCategory}><input type="hidden" name="id" value={category.id} /><input type="hidden" name="direction" value="down" /><Button type="submit" size="sm" variant="outline" disabled={index === categories.length - 1}>下移</Button></form>
                <Button asChild size="sm" variant="outline"><Link href={`/admin/blog/categories?edit=${category.id}`}>編輯</Link></Button>
              </div>
            </article>
          );})}
        </section>

        <form action={saveBlogCategory} className="space-y-4 rounded-md border bg-card p-5 xl:sticky xl:top-6 xl:self-start">
          <div><h2 className="text-lg font-semibold">{editing ? "編輯分類" : "新增分類"}</h2><p className="mt-1 text-sm text-muted-foreground">至少完整填寫一種語言。</p></div>
          {editing ? <input type="hidden" name="id" value={editing.id} /> : null}
          {query.error ? <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{query.error === "slug_exists" ? "同一語言的分類 slug 已存在。" : "請完整填寫至少一種語言的名稱與 slug。"}</div> : null}
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-sm"><span className="font-medium">狀態</span><select name="status" defaultValue={editing?.status || "active"} className="h-10 w-full rounded-md border bg-background px-3"><option value="active">啟用</option><option value="hidden">隱藏</option></select></label>
            <label className="space-y-1 text-sm"><span className="font-medium">排序</span><input type="number" name="sortOrder" defaultValue={editing?.sortOrder ?? allCategories.length} className="h-10 w-full rounded-md border bg-background px-3" /></label>
          </div>
          {routing.locales.map((locale, index) => {
            const value = translations.get(locale);
            return <details key={locale} open={index === 0 || Boolean(value)} className="rounded-md border"><summary className="cursor-pointer px-3 py-2 text-sm font-semibold">{localeLabels[locale]}</summary><div className="space-y-3 border-t p-3">
              <input name={`name_${locale}`} defaultValue={value?.name || ""} placeholder="分類名稱" className="h-10 w-full rounded-md border bg-background px-3" />
              <input name={`slug_${locale}`} defaultValue={value?.slug || ""} placeholder="category-slug" className="h-10 w-full rounded-md border bg-background px-3 font-mono" />
              <textarea name={`description_${locale}`} defaultValue={value?.description || ""} rows={2} placeholder="分類說明" className="w-full rounded-md border bg-background px-3 py-2" />
              <input name={`seoTitle_${locale}`} defaultValue={value?.seoTitle || ""} placeholder="SEO Title" className="h-10 w-full rounded-md border bg-background px-3" />
              <input name={`focusKeyword_${locale}`} defaultValue={value?.focusKeyword || ""} placeholder="Focus Keyword" className="h-10 w-full rounded-md border bg-background px-3" />
              <textarea name={`metaDescription_${locale}`} defaultValue={value?.metaDescription || ""} rows={2} placeholder="Meta Description" className="w-full rounded-md border bg-background px-3 py-2" />
            </div></details>;
          })}
          <div className="flex gap-2"><Button type="submit" className="flex-1">儲存分類</Button>{editing ? <Button asChild type="button" variant="outline"><Link href="/admin/blog/categories">取消</Link></Button> : null}</div>
        </form>
      </div>
    </AdminShell>
  );
}
