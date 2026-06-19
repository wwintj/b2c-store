import Link from "next/link";
import { Prisma } from "@prisma/client";
import { AdminShell } from "@/components/admin-shell";
import { Button } from "@/components/ui/button";
import { blogPostStatusLabels, formatBlogDate, isBlogPostStatus } from "@/lib/blog";
import { prisma } from "@/lib/prisma";

export default async function AdminBlogPostsPage({ searchParams }: { searchParams: Promise<{ status?: string; category?: string; q?: string }> }) {
  const params = await searchParams;
  const status = params.status && isBlogPostStatus(params.status) ? params.status : "";
  const categoryId = params.category || "";
  const q = params.q?.trim() || "";
  const where: Prisma.BlogPostWhereInput = {
    ...(status ? { status } : {}),
    ...(categoryId ? { categoryId } : {}),
    ...(q ? { OR: [{ title: { contains: q } }, { slug: { contains: q } }, { translations: { some: { OR: [{ title: { contains: q } }, { slug: { contains: q } }, { excerpt: { contains: q } }] } } }] } : {})
  };
  const [posts, categories] = await Promise.all([
    prisma.blogPost.findMany({ where, include: { translations: true, category: { include: { translations: true } } }, orderBy: [{ publishedAt: "desc" }, { updatedAt: "desc" }] }),
    prisma.blogCategory.findMany({ include: { translations: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] })
  ]);

  return (
    <AdminShell title="博客文章" description="建立多語言 SEO、教程與資訊內容。" callbackUrl="/admin/blog/posts">
      <div className="space-y-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <form action="/admin/blog/posts" className="grid gap-3 md:grid-cols-[140px_180px_minmax(220px,320px)_auto] md:items-end">
            <label className="space-y-1 text-sm"><span className="font-medium">狀態</span><select name="status" defaultValue={status} className="h-10 w-full rounded-md border bg-background px-3"><option value="">全部</option><option value="draft">草稿</option><option value="published">已發布</option></select></label>
            <label className="space-y-1 text-sm"><span className="font-medium">分類</span><select name="category" defaultValue={categoryId} className="h-10 w-full rounded-md border bg-background px-3"><option value="">全部分類</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.translations.find((item) => item.locale === "zh")?.name || category.translations.find((item) => item.locale === "en")?.name || category.translations[0]?.name || "未命名"}</option>)}</select></label>
            <label className="space-y-1 text-sm"><span className="font-medium">搜尋</span><input name="q" defaultValue={q} placeholder="標題、摘要或 slug" className="h-10 w-full rounded-md border bg-background px-3" /></label>
            <Button type="submit" variant="outline">篩選</Button>
          </form>
          <Button asChild><Link href="/admin/blog/posts/new">新增文章</Link></Button>
        </div>
        {posts.length === 0 ? <p className="rounded-md border p-5 text-sm text-muted-foreground">暫無博客文章。</p> : (
          <div className="overflow-x-auto rounded-md border"><table className="w-full min-w-[940px] text-left text-sm"><thead className="bg-muted/50"><tr><th className="px-3 py-2">標題</th><th className="px-3 py-2">狀態</th><th className="px-3 py-2">分類</th><th className="px-3 py-2">發布時間</th><th className="px-3 py-2">更新時間</th><th className="px-3 py-2">操作</th></tr></thead><tbody>{posts.map((post) => {
            const translation = post.translations.find((item) => item.locale === "zh") || post.translations.find((item) => item.locale === "en") || post.translations[0];
            const category = post.category?.translations.find((item) => item.locale === "zh") || post.category?.translations.find((item) => item.locale === "en") || post.category?.translations[0];
            return <tr key={post.id} className="border-t"><td className="px-3 py-3 font-medium">{translation?.title || post.title}</td><td className="px-3 py-3">{blogPostStatusLabels[post.status as keyof typeof blogPostStatusLabels] || post.status}</td><td className="px-3 py-3">{category?.name || "未分類"}</td><td className="px-3 py-3">{formatBlogDate(post.publishedAt)}</td><td className="px-3 py-3">{post.updatedAt.toLocaleString("zh-TW")}</td><td className="px-3 py-3"><div className="flex gap-2"><Button asChild size="sm" variant="outline"><Link href={`/admin/blog/posts/${post.id}/edit`}>編輯</Link></Button>{post.status === "published" && translation ? <Button asChild size="sm" variant="ghost"><Link href={`/blog/${translation.slug}`} target="_blank">查看前台</Link></Button> : null}</div></td></tr>;
          })}</tbody></table></div>
        )}
      </div>
    </AdminShell>
  );
}
