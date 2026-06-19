import Link from "next/link";
import { Prisma } from "@prisma/client";
import { AdminShell } from "@/components/admin-shell";
import { Button } from "@/components/ui/button";
import { routing } from "@/i18n/routing";
import { duplicateBlogPost, toggleBlogPostStatus } from "@/lib/admin/blog-actions";
import { blogPostStatusLabels, formatBlogDate, isBlogPostStatus } from "@/lib/blog";
import { prisma } from "@/lib/prisma";

function fallbackTranslation<T extends { locale: string }>(translations: T[]) {
  return translations.find((item) => item.locale === "zh") || translations.find((item) => item.locale === "en") || translations[0];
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
  const where: Prisma.BlogPostWhereInput = {
    ...(status ? { status } : {}),
    ...(categoryId ? { categoryId } : {}),
    ...(tagId ? { tags: { some: { tagId } } } : {}),
    ...(q ? { OR: [{ title: { contains: q } }, { slug: { contains: q } }, { translations: { some: { OR: [{ title: { contains: q } }, { slug: { contains: q } }, { excerpt: { contains: q } }] } } }] } : {})
  };
  const [posts, categories, tags] = await Promise.all([
    prisma.blogPost.findMany({
      where,
      include: {
        translations: true,
        category: { include: { translations: true } },
        tags: { include: { tag: { include: { translations: true } } } }
      },
      orderBy: [{ publishedAt: "desc" }, { updatedAt: "desc" }]
    }),
    prisma.blogCategory.findMany({ include: { translations: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
    prisma.blogTag.findMany({ include: { translations: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] })
  ]);

  return (
    <AdminShell title="所有文章" description="搜尋、篩選並管理博客文章的發布、語言與 SEO 狀態。" callbackUrl="/admin/blog/posts">
      <div className="space-y-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <form action="/admin/blog/posts" className="grid flex-1 gap-3 md:grid-cols-2 xl:grid-cols-[130px_170px_170px_minmax(200px,1fr)_auto] xl:items-end">
            <label className="space-y-1 text-sm"><span className="font-medium">狀態</span><select name="status" defaultValue={status} className="h-10 w-full rounded-md border bg-background px-3"><option value="">全部</option><option value="draft">草稿</option><option value="published">已發布</option></select></label>
            <label className="space-y-1 text-sm"><span className="font-medium">分類</span><select name="category" defaultValue={categoryId} className="h-10 w-full rounded-md border bg-background px-3"><option value="">全部分類</option>{categories.map((category) => { const value = fallbackTranslation(category.translations); return <option key={category.id} value={category.id}>{value?.name || "未命名"}</option>; })}</select></label>
            <label className="space-y-1 text-sm"><span className="font-medium">標籤</span><select name="tag" defaultValue={tagId} className="h-10 w-full rounded-md border bg-background px-3"><option value="">全部標籤</option>{tags.map((tag) => { const value = fallbackTranslation(tag.translations); return <option key={tag.id} value={tag.id}>{value?.name || "未命名"}</option>; })}</select></label>
            <label className="space-y-1 text-sm"><span className="font-medium">搜尋</span><input name="q" defaultValue={q} placeholder="標題、摘要或 slug" className="h-10 w-full rounded-md border bg-background px-3" /></label>
            <Button type="submit" variant="outline">篩選</Button>
          </form>
          <Button asChild><Link href="/admin/blog/posts/new">新增文章</Link></Button>
        </div>

        {posts.length === 0 ? <p className="rounded-md border p-5 text-sm text-muted-foreground">暫無博客文章。</p> : (
          <>
          <div className="hidden overflow-x-auto rounded-md border lg:block">
            <table className="w-full min-w-[1180px] text-left text-sm">
              <thead className="bg-muted/50"><tr><th className="px-3 py-2">標題</th><th className="px-3 py-2">狀態</th><th className="px-3 py-2">分類</th><th className="px-3 py-2">標籤</th><th className="px-3 py-2">語言完成度</th><th className="px-3 py-2">SEO 狀態</th><th className="px-3 py-2">發布時間</th><th className="px-3 py-2">最後更新</th><th className="px-3 py-2">操作</th></tr></thead>
              <tbody>{posts.map((post) => {
                const translation = fallbackTranslation(post.translations);
                const category = post.category ? fallbackTranslation(post.category.translations) : null;
                const completed = routing.locales.filter((locale) => post.translations.some((item) => item.locale === locale && item.title && item.content));
                const seoComplete = Boolean(translation?.seoTitle && translation.metaDescription);
                return <tr key={post.id} className="border-t align-top">
                  <td className="px-3 py-3 font-medium">{translation?.title || post.title}<p className="mt-1 font-mono text-xs font-normal text-muted-foreground">{translation?.slug || post.slug}</p></td>
                  <td className="px-3 py-3"><span className={post.status === "published" ? "rounded-full bg-emerald-100 px-2 py-1 text-xs font-medium text-emerald-700" : "rounded-full bg-amber-100 px-2 py-1 text-xs font-medium text-amber-700"}>{blogPostStatusLabels[post.status as keyof typeof blogPostStatusLabels] || post.status}</span></td>
                  <td className="px-3 py-3">{category?.name || "未分類"}</td>
                  <td className="px-3 py-3"><div className="flex max-w-48 flex-wrap gap-1">{post.tags.length ? <>{post.tags.slice(0, 3).map(({ tag }) => { const value = fallbackTranslation(tag.translations); return <span key={tag.id} className="rounded-full bg-muted px-2 py-1 text-xs">{value?.name || "未命名"}</span>; })}{post.tags.length > 3 ? <span className="rounded-full bg-muted px-2 py-1 text-xs">+{post.tags.length - 3}</span> : null}</> : "—"}</div></td>
                  <td className="px-3 py-3 text-xs"><span className="font-medium">{completed.length}/6</span><p className="mt-1 text-muted-foreground">{completed.join(" · ") || "尚未完成"}</p></td>
                  <td className="px-3 py-3"><span className={seoComplete ? "text-emerald-700" : "text-amber-700"}>{seoComplete ? "SEO 完整" : !translation?.seoTitle ? "缺 SEO Title" : "缺 Meta Description"}</span></td>
                  <td className="px-3 py-3">{formatBlogDate(post.publishedAt)}</td><td className="px-3 py-3">{post.updatedAt.toLocaleString("zh-TW")}</td>
                  <td className="px-3 py-3"><div className="flex flex-wrap gap-2"><Button asChild size="sm" variant="outline"><Link href={`/admin/blog/posts/${post.id}/edit`}>編輯</Link></Button>{post.status === "published" && translation ? <Button asChild size="sm" variant="ghost"><Link href={`/blog/${translation.slug}`} target="_blank">查看</Link></Button> : null}<form action={toggleBlogPostStatus}><input type="hidden" name="id" value={post.id} /><Button size="sm" variant="outline">{post.status === "published" ? "轉草稿" : "發布"}</Button></form><form action={duplicateBlogPost}><input type="hidden" name="id" value={post.id} /><Button size="sm" variant="outline">複製</Button></form></div></td>
                </tr>;
              })}</tbody>
            </table>
          </div>
          <div className="grid gap-4 lg:hidden">{posts.map((post) => {
            const translation = fallbackTranslation(post.translations);
            const category = post.category ? fallbackTranslation(post.category.translations) : null;
            const completed = routing.locales.filter((locale) => post.translations.some((item) => item.locale === locale && item.title && item.content));
            const seoComplete = Boolean(translation?.seoTitle && translation.metaDescription);
            const tagNames = post.tags.map(({ tag }) => fallbackTranslation(tag.translations)?.name).filter(Boolean);
            return <article key={post.id} className="space-y-4 rounded-md border bg-card p-4"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="font-semibold">{translation?.title || post.title}</h2><p className="mt-1 truncate font-mono text-xs text-muted-foreground">{translation?.slug || post.slug}</p></div><span className={post.status === "published" ? "shrink-0 rounded-full bg-emerald-100 px-2 py-1 text-xs text-emerald-700" : "shrink-0 rounded-full bg-amber-100 px-2 py-1 text-xs text-amber-700"}>{blogPostStatusLabels[post.status as keyof typeof blogPostStatusLabels] || post.status}</span></div><dl className="grid grid-cols-2 gap-3 text-sm"><div><dt className="text-muted-foreground">分類</dt><dd>{category?.name || "未分類"}</dd></div><div><dt className="text-muted-foreground">語言</dt><dd>{completed.length}/6</dd></div><div><dt className="text-muted-foreground">SEO</dt><dd className={seoComplete ? "text-emerald-700" : "text-amber-700"}>{seoComplete ? "完整" : "待完善"}</dd></div><div><dt className="text-muted-foreground">更新時間</dt><dd>{post.updatedAt.toLocaleDateString("zh-TW")}</dd></div></dl>{tagNames.length ? <div className="flex flex-wrap gap-1">{tagNames.slice(0, 3).map((name) => <span key={name} className="rounded-full bg-muted px-2 py-1 text-xs">{name}</span>)}{tagNames.length > 3 ? <span className="rounded-full bg-muted px-2 py-1 text-xs">+{tagNames.length - 3}</span> : null}</div> : null}<div className="flex flex-wrap gap-2"><Button asChild size="sm" variant="outline"><Link href={`/admin/blog/posts/${post.id}/edit`}>編輯</Link></Button>{post.status === "published" && translation ? <Button asChild size="sm" variant="ghost"><Link href={`/blog/${translation.slug}`} target="_blank">查看</Link></Button> : null}<form action={toggleBlogPostStatus}><input type="hidden" name="id" value={post.id} /><Button size="sm" variant="outline">{post.status === "published" ? "轉草稿" : "發布"}</Button></form><form action={duplicateBlogPost}><input type="hidden" name="id" value={post.id} /><Button size="sm" variant="outline">複製</Button></form></div></article>;
          })}</div>
          </>
        )}
      </div>
    </AdminShell>
  );
}
