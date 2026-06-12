"use client";

import { useRef, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { saveBlogPost, uploadBlogImage } from "@/lib/admin/blog-actions";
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

function slugifyTitle(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function normalizeSlugInput(value: string) {
  return value
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-");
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
  const [content, setContent] = useState(post?.content ?? "");
  const [imageFeedback, setImageFeedback] = useState<{
    type: "idle" | "success" | "error";
    message: string;
  }>({
    type: "idle",
    message: ""
  });
  const [isUploading, startUploadTransition] = useTransition();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  function insertImageMarkdown(url: string, alt = "圖片描述") {
    const markdown = `\n\n![${alt}](${url})\n\n`;
    const textarea = textareaRef.current;
    if (!textarea) {
      setContent((current) => `${current}${markdown}`);
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const nextContent = `${content.slice(0, start)}${markdown}${content.slice(end)}`;
    setContent(nextContent);

    requestAnimationFrame(() => {
      textarea.focus();
      const cursor = start + markdown.length;
      textarea.setSelectionRange(cursor, cursor);
    });
  }

  function handleImageUpload() {
    const file = imageInputRef.current?.files?.[0];
    if (!file) {
      setImageFeedback({
        type: "error",
        message: "請先選擇圖片。"
      });
      return;
    }

    setImageFeedback({
      type: "idle",
      message: ""
    });

    const formData = new FormData();
    formData.append("image", file);

    startUploadTransition(async () => {
      const result = await uploadBlogImage(formData);
      if (result.ok && result.url) {
        insertImageMarkdown(result.url, file.name.replace(/\.[^.]+$/, "") || "圖片描述");
        setImageFeedback({
          type: "success",
          message: result.message
        });
        if (imageInputRef.current) {
          imageInputRef.current.value = "";
        }
      } else {
        setImageFeedback({
          type: "error",
          message: result.message
        });
      }
    });
  }

  return (
    <form action={saveBlogPost} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
      {post?.id ? <input type="hidden" name="id" value={post.id} /> : null}

      <div className="space-y-6">
        <section className="rounded-md border bg-card p-5">
          <h2 className="text-lg font-semibold">文章內容</h2>
          <div className="mt-4 space-y-4">
            <label className="space-y-2 text-sm">
              <span className="font-medium">標題</span>
              <input
                name="title"
                value={title}
                onChange={(event) => {
                  const nextTitle = event.target.value;
                  setTitle(nextTitle);
                  if (!slugEdited) {
                    setSlug(slugifyTitle(nextTitle) || fallbackSlug());
                  }
                }}
                className="h-11 w-full rounded-md border bg-background px-3 text-lg"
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
                  setSlug(normalizeSlugInput(event.target.value));
                }}
                pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                className="h-10 w-full rounded-md border bg-background px-3 font-mono text-sm"
                placeholder="my-blog-post"
                required
              />
              <span className="block text-xs text-muted-foreground">
                僅允許小寫英文、數字和短橫線；空格會自動轉為短橫線。
              </span>
            </label>

            <label className="space-y-2 text-sm">
              <span className="font-medium">摘要</span>
              <textarea
                name="excerpt"
                defaultValue={post?.excerpt ?? ""}
                className="min-h-24 w-full rounded-md border bg-background px-3 py-2"
              />
            </label>

            <section className="space-y-3 rounded-md border bg-muted/30 p-4">
              <div>
                <h3 className="text-sm font-medium">上傳圖片並插入正文</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  支援 jpg、png、webp、svg，最大 10MB。插入格式為 Markdown 圖片語法。
                </p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <input
                  ref={imageInputRef}
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.svg,image/jpeg,image/png,image/webp,image/svg+xml"
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleImageUpload}
                  disabled={isUploading}
                  className="shrink-0"
                >
                  {isUploading ? "上傳中..." : "上傳並插入"}
                </Button>
              </div>
              {imageFeedback.type !== "idle" ? (
                <div
                  className={`rounded-md border px-3 py-2 text-sm ${
                    imageFeedback.type === "success"
                      ? "border-green-200 bg-green-50 text-green-700"
                      : "border-destructive/30 bg-destructive/10 text-destructive"
                  }`}
                >
                  {imageFeedback.message}
                </div>
              ) : null}
            </section>

            <label className="space-y-2 text-sm">
              <span className="font-medium">正文</span>
              <textarea
                ref={textareaRef}
                name="content"
                value={content}
                onChange={(event) => setContent(event.target.value)}
                className="min-h-[28rem] w-full rounded-md border bg-background px-3 py-2 font-mono text-sm leading-7"
                required
              />
              <span className="block text-xs text-muted-foreground">
                支援純文字段落與 Markdown 圖片語法：![圖片描述](圖片URL)。
              </span>
            </label>
          </div>
        </section>
      </div>

      <aside className="space-y-6 lg:sticky lg:top-24">
        <section className="rounded-md border bg-card p-5">
          <h2 className="text-lg font-semibold">發布</h2>
          <div className="mt-4 space-y-4">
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

            <SubmitButton />
          </div>
        </section>

        <section className="rounded-md border bg-card p-5">
          <h2 className="text-lg font-semibold">封面圖</h2>
          <label className="mt-4 block space-y-2 text-sm">
            <span className="font-medium">封面圖 URL</span>
            <input
              name="coverImageUrl"
              defaultValue={post?.coverImageUrl ?? ""}
              className="h-10 w-full rounded-md border bg-background px-3"
              placeholder="/uploads/blog/images/example.webp"
            />
          </label>
        </section>

        <section className="rounded-md border bg-card p-5">
          <h2 className="text-lg font-semibold">SEO 設定</h2>
          <div className="mt-4 space-y-4">
            <label className="space-y-2 text-sm">
              <span className="font-medium">SEO 標題</span>
              <input
                name="seoTitle"
                defaultValue={post?.seoTitle ?? ""}
                className="h-10 w-full rounded-md border bg-background px-3"
              />
            </label>

            <label className="space-y-2 text-sm">
              <span className="font-medium">SEO 描述</span>
              <textarea
                name="seoDescription"
                defaultValue={post?.seoDescription ?? ""}
                className="min-h-28 w-full rounded-md border bg-background px-3 py-2"
              />
            </label>
          </div>
        </section>
      </aside>
    </form>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" disabled={pending} className="w-full">
      {pending ? "保存中..." : "儲存文章"}
    </Button>
  );
}
