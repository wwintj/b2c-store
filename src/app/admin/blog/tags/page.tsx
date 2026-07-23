import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { TaxonomyTranslationFields } from "@/components/admin/blog/taxonomy-translation-fields";
import { Button } from "@/components/ui/button";
import { moveBlogTag, saveBlogTag, toggleBlogTagStatus } from "@/lib/admin/blog-actions";
import { getBlogTags } from "@/lib/blog";
import { getBlogSettings } from "@/lib/blog-settings";
import { getBlogEditorLocaleOrder } from "@/lib/blog-settings-types";

export default async function AdminBlogTagsPage({ searchParams }: { searchParams: Promise<{ edit?: string; saved?: string; notice?: string; error?: string; q?: string; status?: string }> }) {
  const query = await searchParams;
  const settings = await getBlogSettings();
  const editorLocale = settings.editing.defaultEditorLocale;
  const localeOrder = getBlogEditorLocaleOrder(editorLocale);
  const allTags = await getBlogTags(editorLocale);
  const keyword = query.q?.trim().toLowerCase() || "";
  const status = query.status === "active" || query.status === "hidden" ? query.status : "all";
  const tags = allTags.filter((tag) => (status === "all" || tag.status === status) && (!keyword || tag.translations.some((item) => item.name.toLowerCase().includes(keyword) || item.slug.toLowerCase().includes(keyword))));
  const editing = allTags.find((item) => item.id === query.edit);
  return <AdminShell title="標籤" description="管理博客文章的多語言標籤與 SEO。" callbackUrl="/admin/blog/tags"><div className="grid gap-6 xl:grid-cols-[minmax(340px,440px)_minmax(0,1fr)] xl:items-start">
    <section className="order-2 space-y-4">
      {query.saved ? <div className="rounded-md border border-emerald-300 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">标签已成功保存。</div> : null}
      {query.notice ? <div className="rounded-md border border-emerald-300 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">{query.notice === "reordered" ? "标签排序已更新。" : query.notice === "active" ? "标签已启用。" : "标签已隐藏。"}</div> : null}
      <form action="/admin/blog/tags" className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_130px_auto]"><input name="q" defaultValue={query.q || ""} placeholder="搜索名称或 slug" className="h-10 w-full rounded-md border bg-background px-3" /><select name="status" defaultValue={status} className="h-10 rounded-md border bg-background px-3"><option value="all">全部状态</option><option value="active">启用</option><option value="hidden">隐藏</option></select><Button type="submit" variant="outline">筛选</Button></form>
      {tags.length === 0 ? <p className="rounded-md border bg-muted/20 p-5 text-sm text-muted-foreground">{keyword || status !== "all" ? "没有符合当前筛选条件的标签。" : "目前还没有博客标签，可以使用左侧表单新增。"}</p> : tags.map((tag) => {
        const completed = localeOrder.filter((locale) => tag.translations.some((item) => item.locale === locale && item.name && item.slug));
        const value = tag.translation;
        const seoComplete = Boolean(value?.seoTitle && value.metaDescription);
        const allIndex = allTags.findIndex((item) => item.id === tag.id);
        return <article key={tag.id} className="rounded-md border bg-card p-4"><div className="flex flex-col justify-between gap-4 md:flex-row md:items-center"><div><div className="flex items-center gap-2"><h2 className="font-semibold">{value?.name || "未命名标签"}</h2><span className={tag.status === "active" ? "rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-700" : "rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600"}>{tag.status === "active" ? "启用" : "隐藏"}</span></div><p className="mt-1 font-mono text-xs text-muted-foreground">{value?.slug || "—"} · {tag._count.posts} 篇文章</p><p className="mt-2 text-xs text-muted-foreground">语言：{localeOrder.map((locale) => `${locale}${completed.includes(locale) ? " ✓" : " -"}`).join("  ")} · {seoComplete ? "SEO 完整" : "SEO 待完善"}</p></div><div className="flex flex-wrap gap-2"><form action={toggleBlogTagStatus}><input type="hidden" name="id" value={tag.id} /><Button size="sm" variant="outline">{tag.status === "active" ? "隐藏" : "启用"}</Button></form><form action={moveBlogTag}><input type="hidden" name="id" value={tag.id} /><input type="hidden" name="direction" value="up" /><Button size="sm" variant="outline" disabled={allIndex === 0}>上移</Button></form><form action={moveBlogTag}><input type="hidden" name="id" value={tag.id} /><input type="hidden" name="direction" value="down" /><Button size="sm" variant="outline" disabled={allIndex === allTags.length - 1}>下移</Button></form><Button asChild size="sm" variant="outline"><Link href={`/admin/blog/tags?edit=${tag.id}`}>编辑</Link></Button></div></div></article>;
      })}
    </section>
    <form action={saveBlogTag} className="order-1 space-y-4 rounded-md border bg-card p-5 xl:sticky xl:top-6 xl:self-start"><div><h2 className="text-lg font-semibold">{editing ? "编辑标签" : "新增标签"}</h2><p className="mt-1 text-sm text-muted-foreground">至少完整填写一种语言。</p></div>{editing ? <input type="hidden" name="id" value={editing.id} /> : null}{query.error ? <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{query.error === "slug_exists" ? "同一语言的标签 slug 已存在。" : query.error === "not_found" ? "标签不存在或已经被移除。" : "请完整填写至少一种语言的名称与 slug。"}</div> : null}<div className="grid gap-3 sm:grid-cols-2"><label className="space-y-1 text-sm"><span>状态</span><select name="status" defaultValue={editing?.status || "active"} className="h-10 w-full rounded-md border bg-background px-3"><option value="active">启用</option><option value="hidden">隐藏</option></select></label><label className="space-y-1 text-sm"><span>排序</span><input type="number" name="sortOrder" defaultValue={editing?.sortOrder ?? allTags.length} className="h-10 w-full rounded-md border bg-background px-3" /></label></div>
      <TaxonomyTranslationFields translations={editing?.translations || []} entityLabel="标签" defaultEditorLocale={editorLocale} />
      <div className="flex gap-2"><Button type="submit" className="flex-1">保存标签</Button>{editing ? <Button asChild variant="outline"><Link href="/admin/blog/tags">取消</Link></Button> : null}</div></form>
  </div></AdminShell>;
}
