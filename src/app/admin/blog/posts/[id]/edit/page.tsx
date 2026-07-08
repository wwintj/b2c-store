import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { BlogPostForm } from "@/components/admin/blog-post-form";
import { getBlogCategories, getBlogTags } from "@/lib/blog";
import { prisma } from "@/lib/prisma";
import { getBlogSettings } from "@/lib/blog-settings";
import { getSeoSiteDefaults } from "@/lib/seo/metadata";

export default async function EditBlogPostPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; error?: string }> }) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const settings = await getBlogSettings();
  const editorLocale = settings.editing.defaultEditorLocale;
  const [post, categories, tags, seoDefaults] = await Promise.all([prisma.blogPost.findUnique({ where: { id }, include: { translations: true, tags: true } }), getBlogCategories(editorLocale), getBlogTags(editorLocale, true), getSeoSiteDefaults()]);
  if (!post) notFound();
  return <AdminShell title="編輯博客文章" description="管理發布狀態、多語言正文與 SEO。" callbackUrl={`/admin/blog/posts/${id}/edit`}>
    {query.saved ? <div className="mb-5 rounded-md border border-emerald-300 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">文章已成功儲存。</div> : null}
    {query.error ? <div className="mb-5 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{query.error === "slug_exists" ? "同一語言的 slug 已存在。" : "請至少完整填寫一種語言的標題、slug 和正文。"}</div> : null}
    <BlogPostForm post={post} initialDirty={Boolean(query.error)} initialSaveStatus={query.saved ? "saved" : query.error ? "error" : "idle"} defaultEditorLocale={editorLocale} defaultOgImage={seoDefaults.defaultOgImage} categories={categories.map((item) => ({ id: item.id, name: item.translation?.name || "未命名" }))} tags={tags.map((item) => ({ id: item.id, name: item.translation?.name || "未命名" }))} />
  </AdminShell>;
}
