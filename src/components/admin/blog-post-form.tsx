"use client";

import { useState } from "react";
import { saveBlogPost } from "@/lib/admin/blog-actions";
import { Button } from "@/components/ui/button";

export type BlogPostFormValue = {
  id?: string;
  title?: string;
  slug?: string;
  excerpt?: string | null;
  content?: string;
  coverImageUrl?: string | null;
  status?: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  publishedAt?: Date | null;
};

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function fallbackSlug() {
  return `post-${Date.now()}`;
}

function datetimeLocalValue(value?: Date | null) {
  if (!value) {
    return "";
  }

  const offset = value.getTimezoneOffset();
  const localDate = new Date(value.getTime() - offset * 60 * 1000);
  return localDate.toISOString().slice(0, 16);
}

export function BlogPostForm({ post }: { post?: BlogPostFormValue }) {
  const [title, setTitle] = useState(post?.title ?? "");
  const [slug, setSlug] = useState(post?.slug ?? "");
  const [slugEdited, setSlugEdited] = useState(Boolean(post?.slug));

  return (
    <form action={saveBlogPost} className="space-y-8">
      {post?.id ? <input type="hidden" name="id" value={post.id} /> : null}

      <section className="rounded-md border bg-card p-5">
        <h2 className="text-lg font-semibold">文章內容</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-sm">
            <span className="font-medium">標題</span>
            <input
              name="title"
              value={title}
              onChange={(event) => {
                const nextTitle = event.target.value;
                setTitle(nextTitle);
                if (!slugEdited) {
                  setSlug(slugify(nextTitle) || fallbackSlug());
                }
              }}
              className="h-10 w-full rounded-md border bg-background px-3"
              required
            />
          </label>

          <label className="space-y-2 text-sm">
            <span className="font-medium">Slug</span>
            <input
              name="slug"
              value={slug}
              onChange={(event) => {
                setSlugEdited(true);
                setSlug(slugify(event.target.value));
              }}
              pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
              className="h-10 w-full rounded-md border bg-background px-3"
              required
            />
            <span className="block text-xs text-muted-foreground">
              僅允許小寫英文、數字和短橫線。
            </span>
          </label>

          <label className="space-y-2 text-sm md:col-span-2">
            <span className="font-medium">摘要</span>
            <textarea
              name="excerpt"
              defaultValue={post?.excerpt ?? ""}
              className="min-h-24 w-full rounded-md border bg-background px-3 py-2"
            />
          </label>

          <label className="space-y-2 text-sm md:col-span-2">
            <span className="font-medium">正文</span>
            <textarea
              name="content"
              defaultValue={post?.content ?? ""}
              className="min-h-72 w-full rounded-md border bg-background px-3 py-2"
              required
            />
            <span className="block text-xs text-muted-foreground">
              Phase 1 使用純文字 / Markdown 風格內容；前台會按段落和換行排版。
            </span>
          </label>

          <label className="space-y-2 text-sm md:col-span-2">
            <span className="font-medium">封面圖 URL</span>
            <input
              name="coverImageUrl"
              defaultValue={post?.coverImageUrl ?? ""}
              className="h-10 w-full rounded-md border bg-background px-3"
              placeholder="/uploads/products/images/example.webp 或 https://..."
            />
          </label>
        </div>
      </section>

      <section className="rounded-md border bg-card p-5">
        <h2 className="text-lg font-semibold">發布設定</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-sm">
            <span className="font-medium">狀態</span>
            <select
              name="status"
              defaultValue={post?.status ?? "draft"}
              className="h-10 w-full rounded-md border bg-background px-3"
            >
              <option value="draft">草稿</option>
              <option value="published">已發布</option>
            </select>
          </label>

          <label className="space-y-2 text-sm">
            <span className="font-medium">發布時間</span>
            <input
              name="publishedAt"
              type="datetime-local"
              defaultValue={datetimeLocalValue(post?.publishedAt)}
              className="h-10 w-full rounded-md border bg-background px-3"
            />
            <span className="block text-xs text-muted-foreground">
              已發布且留空時會自動使用儲存時間。
            </span>
          </label>
        </div>
      </section>

      <section className="rounded-md border bg-card p-5">
        <h2 className="text-lg font-semibold">SEO 設定</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-sm">
            <span className="font-medium">SEO 標題</span>
            <input
              name="seoTitle"
              defaultValue={post?.seoTitle ?? ""}
              className="h-10 w-full rounded-md border bg-background px-3"
            />
          </label>

          <label className="space-y-2 text-sm md:col-span-2">
            <span className="font-medium">SEO 描述</span>
            <textarea
              name="seoDescription"
              defaultValue={post?.seoDescription ?? ""}
              className="min-h-24 w-full rounded-md border bg-background px-3 py-2"
            />
          </label>
        </div>
      </section>

      <Button type="submit">儲存文章</Button>
    </form>
  );
}
