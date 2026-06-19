import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { Button } from "@/components/ui/button";
import { routing, type Locale } from "@/i18n/routing";
import { moveBlogTag, saveBlogTag } from "@/lib/admin/blog-actions";
import { getBlogTags } from "@/lib/blog";

const localeLabels: Record<Locale, string> = { zh: "中文", en: "English", es: "Español", fr: "Français", ru: "Русский", ar: "العربية" };

export default async function AdminBlogTagsPage({ searchParams }: { searchParams: Promise<{ edit?: string; saved?: string; error?: string; q?: string }> }) {
  const query = await searchParams;
  const allTags = await getBlogTags("zh");
  const keyword = query.q?.trim().toLowerCase() || "";
  const tags = keyword ? allTags.filter((tag) => tag.translations.some((item) => item.name.toLowerCase().includes(keyword) || item.slug.toLowerCase().includes(keyword))) : allTags;
  const editing = allTags.find((item) => item.id === query.edit);
  const translations = new Map(editing?.translations.map((item) => [item.locale, item]));
  return <AdminShell title="標籤" description="管理博客文章的多語言標籤與 SEO。" callbackUrl="/admin/blog/tags"><div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_480px]">
    <section className="space-y-4">
      {query.saved ? <div className="rounded-md border border-emerald-300 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">標籤已成功儲存。</div> : null}
      <form action="/admin/blog/tags" className="flex gap-2"><input name="q" defaultValue={query.q || ""} placeholder="搜尋名稱或 slug" className="h-10 flex-1 rounded-md border bg-background px-3" /><Button type="submit" variant="outline">搜尋</Button></form>
      {tags.length === 0 ? <p className="rounded-md border p-5 text-sm text-muted-foreground">暫無標籤。</p> : tags.map((tag, index) => {
        const completed = routing.locales.filter((locale) => tag.translations.some((item) => item.locale === locale && item.name && item.slug));
        const value = tag.translation;
        const seoComplete = Boolean(value?.seoTitle && value.metaDescription);
        return <article key={tag.id} className="rounded-md border bg-card p-4"><div className="flex flex-col justify-between gap-4 md:flex-row md:items-center"><div><div className="flex items-center gap-2"><h2 className="font-semibold">{value?.name || "未命名標籤"}</h2><span className={tag.status === "active" ? "rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-700" : "rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600"}>{tag.status === "active" ? "啟用" : "隱藏"}</span></div><p className="mt-1 font-mono text-xs text-muted-foreground">{value?.slug || "—"} · {tag._count.posts} 篇文章</p><p className="mt-2 text-xs text-muted-foreground">語言：{routing.locales.map((locale) => `${locale}${completed.includes(locale) ? " ✓" : " -"}`).join("  ")} · {seoComplete ? "SEO 完整" : "SEO 待完善"}</p></div><div className="flex gap-2"><form action={moveBlogTag}><input type="hidden" name="id" value={tag.id} /><input type="hidden" name="direction" value="up" /><Button size="sm" variant="outline" disabled={index === 0}>上移</Button></form><form action={moveBlogTag}><input type="hidden" name="id" value={tag.id} /><input type="hidden" name="direction" value="down" /><Button size="sm" variant="outline" disabled={index === tags.length - 1}>下移</Button></form><Button asChild size="sm" variant="outline"><Link href={`/admin/blog/tags?edit=${tag.id}`}>編輯</Link></Button></div></div></article>;
      })}
    </section>
    <form action={saveBlogTag} className="space-y-4 rounded-md border bg-card p-5 xl:sticky xl:top-6 xl:self-start"><div><h2 className="text-lg font-semibold">{editing ? "編輯標籤" : "新增標籤"}</h2><p className="mt-1 text-sm text-muted-foreground">至少完整填寫一種語言。</p></div>{editing ? <input type="hidden" name="id" value={editing.id} /> : null}{query.error ? <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{query.error === "slug_exists" ? "同一語言的標籤 slug 已存在。" : "請完整填寫至少一種語言的名稱與 slug。"}</div> : null}<div className="grid grid-cols-2 gap-3"><label className="space-y-1 text-sm"><span>狀態</span><select name="status" defaultValue={editing?.status || "active"} className="h-10 w-full rounded-md border bg-background px-3"><option value="active">啟用</option><option value="hidden">隱藏</option></select></label><label className="space-y-1 text-sm"><span>排序</span><input type="number" name="sortOrder" defaultValue={editing?.sortOrder ?? allTags.length} className="h-10 w-full rounded-md border bg-background px-3" /></label></div>
      {routing.locales.map((locale, index) => { const value = translations.get(locale); return <details key={locale} open={index === 0 || Boolean(value)} className="rounded-md border"><summary className="cursor-pointer px-3 py-2 text-sm font-semibold">{localeLabels[locale]}</summary><div className="space-y-3 border-t p-3"><input name={`name_${locale}`} defaultValue={value?.name || ""} placeholder="標籤名稱" className="h-10 w-full rounded-md border bg-background px-3" /><input name={`slug_${locale}`} defaultValue={value?.slug || ""} placeholder="tag-slug" className="h-10 w-full rounded-md border bg-background px-3 font-mono" /><textarea name={`description_${locale}`} defaultValue={value?.description || ""} rows={2} placeholder="描述" className="w-full rounded-md border bg-background px-3 py-2" /><input name={`seoTitle_${locale}`} defaultValue={value?.seoTitle || ""} placeholder="SEO Title" className="h-10 w-full rounded-md border bg-background px-3" /><input name={`focusKeyword_${locale}`} defaultValue={value?.focusKeyword || ""} placeholder="Focus Keyword" className="h-10 w-full rounded-md border bg-background px-3" /><textarea name={`metaDescription_${locale}`} defaultValue={value?.metaDescription || ""} rows={2} placeholder="Meta Description" className="w-full rounded-md border bg-background px-3 py-2" /></div></details>; })}
      <div className="flex gap-2"><Button type="submit" className="flex-1">儲存標籤</Button>{editing ? <Button asChild variant="outline"><Link href="/admin/blog/tags">取消</Link></Button> : null}</div></form>
  </div></AdminShell>;
}
