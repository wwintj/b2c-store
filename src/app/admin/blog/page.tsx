import Link from "next/link";
import { Prisma } from "@prisma/client";
import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { DeleteBlogPostButton } from "@/components/admin/delete-blog-post-button";
import { Button } from "@/components/ui/button";
import {
  blogPostStatusLabels,
  formatBlogDate,
  isBlogPostStatus
} from "@/lib/blog";
import { prisma } from "@/lib/prisma";

const errorMessages: Record<string, string> = {
  missing_required_fields: "請填寫必填欄位，並確認 slug 格式正確。",
  slug_exists: "slug 已存在，請更換一個。",
  post_not_found: "文章不存在。"
};

function buildBlogQuery(params: {
  status?: string;
  q?: string;
  error?: string;
}) {
  const searchParams = new URLSearchParams();
  if (params.status) searchParams.set("status", params.status);
  if (params.q) searchParams.set("q", params.q);
  if (params.error) searchParams.set("error", params.error);
  const query = searchParams.toString();
  return `/admin/blog${query ? `?${query}` : ""}`;
}

export default async function AdminBlogPage({
  searchParams
}: {
  searchParams: Promise<{ status?: string; q?: string; error?: string }>;
}) {
  noStore();

  const params = await searchParams;
  const status = params.status && isBlogPostStatus(params.status) ? params.status : "";
  const q = params.q?.trim() ?? "";
  const where: Prisma.BlogPostWhereInput = {
    ...(status ? { status } : {}),
    ...(q
      ? {
          OR: [
            { title: { contains: q } },
            { slug: { contains: q } },
            { excerpt: { contains: q } }
          ]
        }
      : {})
  };
  const posts = await prisma.blogPost.findMany({
    where,
    orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }]
  });

  return (
    <AdminShell title="部落格管理" description="新增、編輯、發布或刪除部落格文章。">
      <div className="space-y-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <form action="/admin/blog" className="grid gap-3 md:grid-cols-[160px_minmax(220px,320px)_auto] md:items-end">
            <label className="space-y-1 text-sm">
              <span className="font-medium">狀態</span>
              <select
                name="status"
                defaultValue={status}
                className="h-10 w-full rounded-md border bg-background px-3"
              >
                <option value="">全部</option>
                <option value="draft">草稿</option>
                <option value="published">已發布</option>
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-medium">搜尋</span>
              <input
                name="q"
                defaultValue={q}
                placeholder="標題、摘要或 slug"
                className="h-10 w-full rounded-md border bg-background px-3"
              />
            </label>
            <Button type="submit" variant="outline" className="md:self-end">
              篩選
            </Button>
          </form>
          <Button asChild className="md:self-end">
            <Link href="/admin/blog/new">新增文章</Link>
          </Button>
        </div>

        {params.error ? (
          <div className="rounded-md border bg-muted p-3 text-sm text-muted-foreground">
            {errorMessages[params.error] ?? "操作失敗，請稍後再試。"}
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2 text-sm">
          <Button asChild variant={!status ? "default" : "outline"} size="sm">
            <Link href={buildBlogQuery({ q })}>全部</Link>
          </Button>
          <Button asChild variant={status === "draft" ? "default" : "outline"} size="sm">
            <Link href={buildBlogQuery({ status: "draft", q })}>草稿</Link>
          </Button>
          <Button asChild variant={status === "published" ? "default" : "outline"} size="sm">
            <Link href={buildBlogQuery({ status: "published", q })}>已發布</Link>
          </Button>
        </div>

        {posts.length === 0 ? (
          <p className="rounded-md border p-5 text-sm text-muted-foreground">暫無文章。</p>
        ) : (
          <div className="overflow-x-auto rounded-md border">
            <table className="min-w-[920px] w-full text-left text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-3 py-2 font-medium">標題</th>
                  <th className="px-3 py-2 font-medium">Slug</th>
                  <th className="px-3 py-2 font-medium">狀態</th>
                  <th className="px-3 py-2 font-medium">發布時間</th>
                  <th className="px-3 py-2 font-medium">更新時間</th>
                  <th className="px-3 py-2 font-medium">操作</th>
                </tr>
              </thead>
              <tbody>
                {posts.map((post) => (
                  <tr key={post.id} className="border-t align-top">
                    <td className="px-3 py-3">{post.title}</td>
                    <td className="px-3 py-3">{post.slug}</td>
                    <td className="px-3 py-3">
                      {blogPostStatusLabels[post.status as keyof typeof blogPostStatusLabels] ?? post.status}
                    </td>
                    <td className="px-3 py-3">{formatBlogDate(post.publishedAt)}</td>
                    <td className="px-3 py-3">{post.updatedAt.toLocaleString("zh-TW")}</td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-2">
                        <Button asChild variant="outline" size="sm">
                          <Link href={`/admin/blog/${post.id}`}>編輯</Link>
                        </Button>
                        <DeleteBlogPostButton id={post.id} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
