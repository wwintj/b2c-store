"use client";
/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { routing, type Locale } from "@/i18n/routing";
import { saveBlogPost, uploadBlogImage } from "@/lib/admin/blog-actions";
import { Button } from "@/components/ui/button";

const secondaryLocales = routing.locales.filter((locale) => locale !== "zh");
const localeLabels: Record<Locale, string> = { zh: "中文", en: "English", es: "Español", fr: "Français", ru: "Русский", ar: "العربية" };

type TranslationValue = {
  locale: string; title: string; slug: string; excerpt: string | null; content: string;
  seoTitle: string | null; focusKeyword: string | null; metaDescription: string | null;
  ogTitle: string | null; ogDescription: string | null; ogImageUrl: string | null;
};

export type BlogPostFormValue = {
  id?: string; status?: string; categoryId?: string | null; coverImageUrl?: string | null;
  sortOrder?: number; publishedAt?: Date | null; translations?: TranslationValue[];
  tags?: Array<{ tagId: string }>;
};

function datetimeLocalValue(value?: Date | null) {
  if (!value) return "";
  const offset = value.getTimezoneOffset();
  return new Date(value.getTime() - offset * 60_000).toISOString().slice(0, 16);
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return <Button type="submit" disabled={pending} className="w-full">{pending ? "儲存中..." : "儲存文章"}</Button>;
}

function ContentFields({ locale, value, onProgress }: { locale: Locale; value?: TranslationValue; onProgress: (locale: Locale, field: "title" | "content", value: string) => void }) {
  return <section className="space-y-4 rounded-md border bg-card p-5"><div><h2 className="text-lg font-semibold">{locale === "zh" ? "主語言文章內容" : `${localeLabels[locale]} 文章內容`}</h2><p className="mt-1 text-sm text-muted-foreground">標題、摘要與 Markdown 正文。</p></div><label className="space-y-2 text-sm"><span className="font-medium">標題</span><input name={`title_${locale}`} defaultValue={value?.title || ""} onChange={(event) => onProgress(locale, "title", event.target.value)} className="h-11 w-full rounded-md border bg-background px-3 text-lg" /></label><label className="space-y-2 text-sm"><span className="font-medium">Slug</span><input name={`slug_${locale}`} defaultValue={value?.slug || ""} placeholder="lowercase-slug" className="h-10 w-full rounded-md border bg-background px-3 font-mono" /></label><label className="space-y-2 text-sm"><span className="font-medium">摘要</span><textarea name={`excerpt_${locale}`} defaultValue={value?.excerpt || ""} rows={3} className="w-full rounded-md border bg-background px-3 py-2" /></label><label className="space-y-2 text-sm"><span className="font-medium">正文</span><textarea name={`content_${locale}`} defaultValue={value?.content || ""} onChange={(event) => onProgress(locale, "content", event.target.value)} rows={18} className="min-h-[28rem] w-full rounded-md border bg-background px-3 py-2 font-mono text-sm leading-7" /><span className="block text-xs text-muted-foreground">支援 ## 標題、### 小標題、- 列表、段落及 ![alt](url) 圖片。</span></label></section>;
}

function SeoFields({ locale, value, onSeoProgress }: { locale: Locale; value?: TranslationValue; onSeoProgress?: (field: "seoTitle" | "focusKeyword" | "metaDescription", value: string) => void }) {
  return <section className="space-y-4 rounded-md border bg-card p-5"><div><h2 className="text-lg font-semibold">SEO 設置</h2><p className="mt-1 text-sm text-muted-foreground">SEO 缺失仅作提示，不阻止保存或发布。</p></div><div className="grid gap-4 md:grid-cols-2"><label className="space-y-2 text-sm"><span className="font-medium">SEO Title</span><input name={`seoTitle_${locale}`} defaultValue={value?.seoTitle || ""} onChange={(event) => onSeoProgress?.("seoTitle", event.target.value)} className="h-10 w-full rounded-md border bg-background px-3" /></label><label className="space-y-2 text-sm"><span className="font-medium">Focus Keyword</span><input name={`focusKeyword_${locale}`} defaultValue={value?.focusKeyword || ""} onChange={(event) => onSeoProgress?.("focusKeyword", event.target.value)} className="h-10 w-full rounded-md border bg-background px-3" /></label><label className="space-y-2 text-sm md:col-span-2"><span className="font-medium">Meta Description</span><textarea name={`metaDescription_${locale}`} defaultValue={value?.metaDescription || ""} onChange={(event) => onSeoProgress?.("metaDescription", event.target.value)} rows={3} className="w-full rounded-md border bg-background px-3 py-2" /><span className="block text-xs text-muted-foreground">建議 120–160 字符。</span></label><label className="space-y-2 text-sm"><span className="font-medium">OG Title</span><input name={`ogTitle_${locale}`} defaultValue={value?.ogTitle || ""} className="h-10 w-full rounded-md border bg-background px-3" /></label><label className="space-y-2 text-sm"><span className="font-medium">OG Image URL</span><input name={`ogImageUrl_${locale}`} defaultValue={value?.ogImageUrl || ""} className="h-10 w-full rounded-md border bg-background px-3" /></label><label className="space-y-2 text-sm md:col-span-2"><span className="font-medium">OG Description</span><textarea name={`ogDescription_${locale}`} defaultValue={value?.ogDescription || ""} rows={3} className="w-full rounded-md border bg-background px-3 py-2" /></label></div></section>;
}

export function BlogPostForm({ post, categories, tags }: { post?: BlogPostFormValue; categories: Array<{ id: string; name: string }>; tags: Array<{ id: string; name: string }> }) {
  const values = useMemo(() => new Map(post?.translations?.map((item) => [item.locale, item])), [post?.translations]);
  const [activeLocale, setActiveLocale] = useState<Locale>("en");
  const [status, setStatus] = useState(post?.status || "draft");
  const [coverImageUrl, setCoverImageUrl] = useState(post?.coverImageUrl || "");
  const [uploading, startUpload] = useTransition();
  const [uploadMessage, setUploadMessage] = useState("");
  const [progress, setProgress] = useState<Record<string, { title: string; content: string }>>(() => Object.fromEntries(routing.locales.map((locale) => [locale, { title: values.get(locale)?.title || "", content: values.get(locale)?.content || "" }])));
  const zh = values.get("zh");
  const [seoProgress, setSeoProgress] = useState({ seoTitle: zh?.seoTitle || "", focusKeyword: zh?.focusKeyword || "", metaDescription: zh?.metaDescription || "" });
  const completed = routing.locales.filter((locale) => progress[locale]?.title && progress[locale]?.content);
  const previewSlug = zh?.slug || values.get("en")?.slug || post?.translations?.[0]?.slug;

  function updateProgress(locale: Locale, field: "title" | "content", value: string) { setProgress((current) => ({ ...current, [locale]: { ...current[locale], [field]: value } })); }
  function uploadCover(file: File | undefined) { if (!file) return; const data = new FormData(); data.set("image", file); setUploadMessage(""); startUpload(async () => { const result = await uploadBlogImage(data); if (result.ok && result.url) setCoverImageUrl(result.url); setUploadMessage(result.message); }); }

  return <form action={saveBlogPost} className="grid gap-6 xl:grid-cols-[minmax(0,7fr)_minmax(300px,3fr)] xl:items-start">{post?.id ? <input type="hidden" name="id" value={post.id} /> : null}
    <div className="min-w-0 space-y-6">
      <ContentFields locale="zh" value={zh} onProgress={updateProgress} />
      <SeoFields locale="zh" value={zh} onSeoProgress={(field, value) => setSeoProgress((current) => ({ ...current, [field]: value }))} />
      <details className="rounded-md border bg-card"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-lg font-semibold"><span>多語言內容</span><span className="text-sm font-normal text-muted-foreground">{completed.length}/6 已完成</span></summary><div className="border-t p-4"><div className="mb-5 flex gap-1 overflow-x-auto pb-1">{secondaryLocales.map((locale) => <button key={locale} type="button" onClick={() => setActiveLocale(locale)} className={activeLocale === locale ? "whitespace-nowrap rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground" : "whitespace-nowrap rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted"}>{localeLabels[locale]} {completed.includes(locale) ? "✓" : "-"}</button>)}</div>{secondaryLocales.map((locale) => <div key={locale} className={activeLocale === locale ? "space-y-6" : "hidden"}><ContentFields locale={locale} value={values.get(locale)} onProgress={updateProgress} /><SeoFields locale={locale} value={values.get(locale)} /></div>)}</div></details>
    </div>
    <aside className="min-w-0 space-y-5 xl:sticky xl:top-6">
      <section className="space-y-4 rounded-md border bg-card p-5"><h2 className="text-lg font-semibold">發布設置</h2><label className="space-y-2 text-sm"><span className="font-medium">狀態</span><select name="status" value={status} onChange={(event) => setStatus(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3"><option value="draft">草稿</option><option value="published">已發布</option></select></label><label className="space-y-2 text-sm"><span className="font-medium">分類</span><select name="categoryId" defaultValue={post?.categoryId || ""} className="h-10 w-full rounded-md border bg-background px-3"><option value="">未分類</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label><label className="space-y-2 text-sm"><span className="font-medium">發布時間</span><input type="datetime-local" name="publishedAt" defaultValue={datetimeLocalValue(post?.publishedAt)} className="h-10 w-full rounded-md border bg-background px-3" /></label><label className="space-y-2 text-sm"><span className="font-medium">排序</span><input type="number" name="sortOrder" defaultValue={post?.sortOrder ?? 0} className="h-10 w-full rounded-md border bg-background px-3" /></label></section>
      <section className="space-y-3 rounded-md border bg-card p-5"><h2 className="font-semibold">標籤</h2>{post?.tags?.filter((selected) => !tags.some((tag) => tag.id === selected.tagId)).map((selected) => <input key={selected.tagId} type="hidden" name="tagIds" value={selected.tagId} />)}{tags.length ? <div className="flex max-h-48 flex-wrap gap-2 overflow-y-auto">{tags.map((tag) => <label key={tag.id} className="flex items-center gap-2 rounded-full border px-3 py-2 text-sm"><input type="checkbox" name="tagIds" value={tag.id} defaultChecked={post?.tags?.some((item) => item.tagId === tag.id)} />{tag.name}</label>)}</div> : <p className="text-sm text-muted-foreground">尚無可用標籤。</p>}</section>
      <section className="space-y-3 rounded-md border bg-card p-5"><h2 className="font-semibold">封面圖</h2><input name="coverImageUrl" value={coverImageUrl} onChange={(event) => setCoverImageUrl(event.target.value)} placeholder="封面圖 URL" className="h-10 w-full rounded-md border bg-background px-3" /><input type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" disabled={uploading} onChange={(event) => uploadCover(event.target.files?.[0])} className="block w-full text-sm" />{uploadMessage ? <p className="rounded-md border bg-muted/30 px-3 py-2 text-sm">{uploadMessage}</p> : null}{coverImageUrl ? <img src={coverImageUrl} alt="文章封面預覽" className="h-36 w-full rounded-md border object-cover" /> : null}</section>
      <section className="space-y-3 rounded-md border bg-card p-5"><h2 className="font-semibold">內容狀態</h2><p className="text-sm">多語言完成度：<strong>{completed.length}/6</strong></p><div className="flex flex-wrap gap-2 text-xs">{routing.locales.map((locale) => <span key={locale} className={completed.includes(locale) ? "rounded-full bg-emerald-100 px-2 py-1 text-emerald-700" : "rounded-full bg-muted px-2 py-1 text-muted-foreground"}>{locale} {completed.includes(locale) ? "✓" : "-"}</span>)}</div><div className="border-t pt-3 text-sm"><p className={seoProgress.seoTitle ? "text-emerald-700" : "text-muted-foreground"}>{seoProgress.seoTitle ? "✓" : "-"} SEO Title</p><p className={seoProgress.metaDescription ? "text-emerald-700" : "text-muted-foreground"}>{seoProgress.metaDescription ? "✓" : "-"} Meta Description</p><p className={seoProgress.focusKeyword ? "text-emerald-700" : "text-muted-foreground"}>{seoProgress.focusKeyword ? "✓" : "-"} Focus Keyword</p></div></section>
      <section className="space-y-2 rounded-md border bg-card p-5"><SubmitButton />{post?.id && status === "published" && previewSlug ? <Button asChild type="button" variant="outline" className="w-full"><Link href={`/blog/${previewSlug}`} target="_blank">查看前台</Link></Button> : <Button type="button" variant="outline" disabled className="w-full">發布後可預覽</Button>}</section>
    </aside>
  </form>;
}
