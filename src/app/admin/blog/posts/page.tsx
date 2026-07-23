import Link from "next/link";
import { Prisma } from "@prisma/client";
import { AdminShell } from "@/components/admin-shell";
import { BlogPostsManager, type AdminBlogPostRow } from "@/components/admin/blog/blog-posts-manager";
import { Button } from "@/components/ui/button";
import { blogPostStatusLabels, formatBlogDate, isBlogPostStatus } from "@/lib/blog";
import { getBlogSettings } from "@/lib/blog-settings";
import { getBlogEditorFallbackOrder, getBlogEditorLocaleOrder, type BlogSettings } from "@/lib/blog-settings-types";
import { prisma } from "@/lib/prisma";

function fallbackTranslation<T extends { locale: string }>(translations: T[], editorLocale: BlogSettings["editing"]["defaultEditorLocale"]) {
  return getBlogEditorFallbackOrder(editorLocale).map((locale) => translations.find((item) => item.locale === locale)).find(Boolean) || translations[0];
}

function statusHref(status: string, filters: { categoryId: string; tagId: string; q: string }) {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (filters.categoryId) params.set("category", filters.categoryId);
  if (filters.tagId) params.set("tag", filters.tagId);
  if (filters.q) params.set("q", filters.q);
  const query = params.toString();
  return `/admin/blog/posts${query ? `?${query}` : ""}`;
}

export default async function AdminBlogPostsPage({
  searchParams
}: {
  searchParams: Promise<{ status?: string; category?: string; tag?: string; q?: string }>;
}) {
  const params = await searchParams;
  const status = params.status && isBlogPostStatus(params.status) ? params.status : "";
  const categoryId = params.category || "";
  const tagId = params.tag || "";
  const q = params.q?.trim() || "";
  const settings = await getBlogSettings();
  const editorLocale = settings.editing.defaultEditorLocale;
  const localeOrder = getBlogEditorLocaleOrder(editorLocale);
  const where: Prisma.BlogPostWhereInput = {
    status: status || { in: ["draft", "published", "noindex_archived"] },
    ...(categoryId ? { categoryId } : {}),
    ...(tagId ? { tags: { some: { tagId } } } : {}),
    ...(q ? { OR: [{ title: { contains: q } }, { slug: { contains: q } }, { translations: { some: { OR: [{ title: { contains: q } }, { slug: { contains: q } }, { excerpt: { contains: q } }] } } }] } : {})
  };

  const [posts, categories, tags, publishedCount, draftCount, noindexArchivedCount, archivedCount] = await Promise.all([
    prisma.blogPost.findMany({
      where,
      include: { translations: true, category: { include: { translations: true } }, tags: { include: { tag: { include: { translations: true } } } } },
      orderBy: [{ publishedAt: "desc" }, { updatedAt: "desc" }]
    }),
    prisma.blogCategory.findMany({ include: { translations: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
    prisma.blogTag.findMany({ include: { translations: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
    prisma.blogPost.count({ where: { status: "published" } }),
    prisma.blogPost.count({ where: { status: "draft" } }),
    prisma.blogPost.count({ where: { status: "noindex_archived" } }),
    prisma.blogPost.count({ where: { status: "archived" } })
  ]);

  const rows: AdminBlogPostRow[] = posts.map((post) => {
    const translation = fallbackTranslation(post.translations, editorLocale);
    const category = post.category ? fallbackTranslation(post.category.translations, editorLocale) : null;
    const completedLocales = localeOrder.filter((locale) => post.translations.some((item) => item.locale === locale && item.title && item.content));
    const seoComplete = Boolean(translation?.seoTitle && translation.metaDescription);
    return {
      id: post.id,
      title: translation?.title || post.title,
      slug: translation?.slug || post.slug,
      status: post.status,
      statusLabel: blogPostStatusLabels[post.status as keyof typeof blogPostStatusLabels] || post.status,
      categoryName: category?.name || "未分类",
      tagNames: post.tags.map(({ tag }) => fallbackTranslation(tag.translations, editorLocale)?.name).filter((name): name is string => Boolean(name)),
      completedLocales,
      seoStatus: seoComplete ? "SEO 完整" : !translation?.seoTitle ? "缺 SEO Title" : "缺 Meta Description",
      seoComplete,
      publishedAt: formatBlogDate(post.publishedAt),
      updatedAt: post.updatedAt.toLocaleString("zh-TW")
    };
  });
  const filters = { categoryId, tagId, q };
  const states = [
    { value: "", label: "全部", count: publishedCount + draftCount + noindexArchivedCount },
    { value: "published", label: "已发布", count: publishedCount },
    { value: "draft", label: "草稿", count: draftCount },
    { value: "noindex_archived", label: "Noindex 归档", count: noindexArchivedCount },
    { value: "archived", label: "回收站", count: archivedCount }
  ];

  return (
    <AdminShell title="所有文章" description="管理文章发布、草稿与回收站生命周期。" callbackUrl="/admin/blog/posts">
      <div className="space-y-5">
        <nav className="flex flex-wrap gap-2" aria-label="文章状态">
          {states.map((item) => <Button key={item.value || "all"} asChild size="sm" variant={status === item.value ? "default" : "outline"}><Link href={statusHref(item.value, filters)}>{item.label} {item.count}</Link></Button>)}
        </nav>
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <form action="/admin/blog/posts" className="grid flex-1 gap-3 md:grid-cols-2 xl:grid-cols-[130px_170px_170px_minmax(200px,1fr)_auto] xl:items-end">
            <label className="space-y-1 text-sm"><span className="font-medium">状态</span><select name="status" defaultValue={status} className="h-10 w-full rounded-md border bg-background px-3"><option value="">全部</option><option value="published">已发布</option><option value="draft">草稿</option><option value="noindex_archived">Noindex 归档</option><option value="archived">回收站</option></select></label>
            <label className="space-y-1 text-sm"><span className="font-medium">分类</span><select name="category" defaultValue={categoryId} className="h-10 w-full rounded-md border bg-background px-3"><option value="">全部分类</option>{categories.map((category) => { const value = fallbackTranslation(category.translations, editorLocale); return <option key={category.id} value={category.id}>{value?.name || "未命名"}</option>; })}</select></label>
            <label className="space-y-1 text-sm"><span className="font-medium">标签</span><select name="tag" defaultValue={tagId} className="h-10 w-full rounded-md border bg-background px-3"><option value="">全部标签</option>{tags.map((tag) => { const value = fallbackTranslation(tag.translations, editorLocale); return <option key={tag.id} value={tag.id}>{value?.name || "未命名"}</option>; })}</select></label>
            <label className="space-y-1 text-sm"><span className="font-medium">搜索</span><input name="q" defaultValue={q} placeholder="标题、摘要或 slug" className="h-10 w-full rounded-md border bg-background px-3" /></label>
            <Button type="submit" variant="outline" className="md:col-span-2 xl:col-span-1">筛选</Button>
          </form>
          <Button asChild className="w-full sm:w-auto"><Link href="/admin/blog/posts/new">新增文章</Link></Button>
        </div>
        <BlogPostsManager posts={rows} archivedView={status === "archived"} emptyMessage={status === "archived" ? "回收站目前没有文章。" : status || categoryId || tagId || q ? "没有符合当前筛选条件的文章，请调整筛选后重试。" : "目前还没有博客文章，可以先新增一篇草稿。"} />
      </div>
    </AdminShell>
  );
}
