"use client";

import { useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { routing, type Locale } from "@/i18n/routing";
import { saveBlogPost, uploadBlogImage } from "@/lib/admin/blog-actions";
import { Button } from "@/components/ui/button";

const localeLabels: Record<Locale, string> = {
  zh: "中文", en: "English", es: "Español", fr: "Français", ru: "Русский", ar: "العربية"
};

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

export function BlogPostForm({
  post,
  categories,
  tags
}: {
  post?: BlogPostFormValue;
  categories: Array<{ id: string; name: string }>;
  tags: Array<{ id: string; name: string }>;
}) {
  const [coverImageUrl, setCoverImageUrl] = useState(post?.coverImageUrl ?? "");
  const [uploading, startUpload] = useTransition();
  const [uploadMessage, setUploadMessage] = useState("");
  const translations = new Map(post?.translations?.map((item) => [item.locale, item]));

  function uploadCover(file: File | undefined) {
    if (!file) return;
    const data = new FormData();
    data.set("image", file);
    setUploadMessage("");
    startUpload(async () => {
      const result = await uploadBlogImage(data);
      if (result.ok && result.url) setCoverImageUrl(result.url);
      setUploadMessage(result.message);
    });
  }

  return (
    <form action={saveBlogPost} className="space-y-6">
      {post?.id ? <input type="hidden" name="id" value={post.id} /> : null}
      <section className="grid gap-5 rounded-md border bg-card p-5 md:grid-cols-2 xl:grid-cols-5">
        <label className="space-y-2 text-sm"><span className="font-medium">狀態</span><select name="status" defaultValue={post?.status ?? "draft"} className="h-10 w-full rounded-md border bg-background px-3"><option value="draft">草稿</option><option value="published">已發布</option></select></label>
        <label className="space-y-2 text-sm"><span className="font-medium">分類</span><select name="categoryId" defaultValue={post?.categoryId ?? ""} className="h-10 w-full rounded-md border bg-background px-3"><option value="">未分類</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
        <label className="space-y-2 text-sm"><span className="font-medium">發布時間</span><input type="datetime-local" name="publishedAt" defaultValue={datetimeLocalValue(post?.publishedAt)} className="h-10 w-full rounded-md border bg-background px-3" /></label>
        <label className="space-y-2 text-sm"><span className="font-medium">排序</span><input type="number" name="sortOrder" defaultValue={post?.sortOrder ?? 0} className="h-10 w-full rounded-md border bg-background px-3" /></label>
        <div className="flex items-end"><SubmitButton /></div>
      </section>

      <section className="space-y-4 rounded-md border bg-card p-5">
        <div><h2 className="text-lg font-semibold">標籤</h2><p className="mt-1 text-sm text-muted-foreground">可為文章選擇多個啟用中的標籤。</p></div>
        {post?.tags?.filter((selected) => !tags.some((tag) => tag.id === selected.tagId)).map((selected) => <input key={selected.tagId} type="hidden" name="tagIds" value={selected.tagId} />)}
        {tags.length ? <div className="flex flex-wrap gap-3">{tags.map((tag) => <label key={tag.id} className="flex items-center gap-2 rounded-full border bg-background px-3 py-2 text-sm"><input type="checkbox" name="tagIds" value={tag.id} defaultChecked={post?.tags?.some((item) => item.tagId === tag.id)} className="h-4 w-4" />{tag.name}</label>)}</div> : <p className="text-sm text-muted-foreground">尚無可用標籤，可先到「標籤」頁新增。</p>}
      </section>

      <section className="space-y-4 rounded-md border bg-card p-5">
        <h2 className="text-lg font-semibold">封面圖</h2>
        <input name="coverImageUrl" value={coverImageUrl} onChange={(event) => setCoverImageUrl(event.target.value)} placeholder="/uploads/blog/images/example.webp" className="h-10 w-full rounded-md border bg-background px-3" />
        <input type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" disabled={uploading} onChange={(event) => uploadCover(event.target.files?.[0])} className="block text-sm" />
        {uploadMessage ? <p className="rounded-md border bg-muted/30 px-3 py-2 text-sm">{uploadMessage}</p> : null}
        {coverImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={coverImageUrl} alt="文章封面預覽" className="h-44 w-full max-w-sm rounded-md border object-cover" />
        ) : null}
      </section>

      <section className="space-y-4">
        <div><h2 className="text-lg font-semibold">多語言文章內容與 SEO</h2><p className="text-sm text-muted-foreground">至少完整填寫一種語言。空白語言不會建立翻譯。</p></div>
        {routing.locales.map((locale, index) => {
          const value = translations.get(locale);
          return (
            <details key={locale} open={index === 0 || Boolean(value)} className="rounded-md border bg-card">
              <summary className="cursor-pointer px-5 py-4 font-semibold">{localeLabels[locale]} ({locale})</summary>
              <div className="grid gap-4 border-t p-5 md:grid-cols-2">
                <label className="space-y-2 text-sm"><span className="font-medium">標題</span><input name={`title_${locale}`} defaultValue={value?.title ?? ""} className="h-10 w-full rounded-md border bg-background px-3" /></label>
                <label className="space-y-2 text-sm"><span className="font-medium">Slug</span><input name={`slug_${locale}`} defaultValue={value?.slug ?? ""} placeholder="lowercase-slug" className="h-10 w-full rounded-md border bg-background px-3 font-mono" /></label>
                <label className="space-y-2 text-sm md:col-span-2"><span className="font-medium">摘要</span><textarea name={`excerpt_${locale}`} defaultValue={value?.excerpt ?? ""} rows={3} className="w-full rounded-md border bg-background px-3 py-2" /></label>
                <label className="space-y-2 text-sm md:col-span-2"><span className="font-medium">正文（簡單 Markdown）</span><textarea name={`content_${locale}`} defaultValue={value?.content ?? ""} rows={18} className="w-full rounded-md border bg-background px-3 py-2 font-mono leading-7" /><span className="block text-xs text-muted-foreground">支援 ## 標題、### 小標題、- 列表、段落及 ![alt](url) 圖片。</span></label>
                <label className="space-y-2 text-sm"><span className="font-medium">SEO Title</span><input name={`seoTitle_${locale}`} defaultValue={value?.seoTitle ?? ""} className="h-10 w-full rounded-md border bg-background px-3" /></label>
                <label className="space-y-2 text-sm"><span className="font-medium">Focus Keyword</span><input name={`focusKeyword_${locale}`} defaultValue={value?.focusKeyword ?? ""} className="h-10 w-full rounded-md border bg-background px-3" /></label>
                <label className="space-y-2 text-sm md:col-span-2"><span className="font-medium">Meta Description</span><textarea name={`metaDescription_${locale}`} defaultValue={value?.metaDescription ?? ""} rows={3} className="w-full rounded-md border bg-background px-3 py-2" /></label>
                <label className="space-y-2 text-sm"><span className="font-medium">OG Title</span><input name={`ogTitle_${locale}`} defaultValue={value?.ogTitle ?? ""} className="h-10 w-full rounded-md border bg-background px-3" /></label>
                <label className="space-y-2 text-sm"><span className="font-medium">OG Image URL</span><input name={`ogImageUrl_${locale}`} defaultValue={value?.ogImageUrl ?? ""} className="h-10 w-full rounded-md border bg-background px-3" /></label>
                <label className="space-y-2 text-sm md:col-span-2"><span className="font-medium">OG Description</span><textarea name={`ogDescription_${locale}`} defaultValue={value?.ogDescription ?? ""} rows={3} className="w-full rounded-md border bg-background px-3 py-2" /></label>
              </div>
            </details>
          );
        })}
      </section>
      <div className="flex justify-end"><div className="w-full sm:w-56"><SubmitButton /></div></div>
    </form>
  );
}
