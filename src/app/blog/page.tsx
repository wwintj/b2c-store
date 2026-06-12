/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { formatBlogDate, getPublishedBlogPosts } from "@/lib/blog";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "部落格 | B2C Store",
  description: "B2C Store 的文章、產品筆記與更新內容。"
};

export default async function BlogPage() {
  noStore();

  const posts = await getPublishedBlogPosts();

  return (
    <StorefrontShell>
      <section className="min-h-[calc(100vh-13rem)] space-y-8 py-12">
        <section className="max-w-3xl space-y-3">
          <p className="text-sm uppercase tracking-wide text-muted-foreground">部落格</p>
          <h1 className="text-4xl font-semibold">文章與更新內容</h1>
          <p className="text-muted-foreground">
            查看產品指南、品牌更新與使用說明。
          </p>
        </section>

        {posts.length === 0 ? (
          <p className="rounded-md border bg-muted/30 p-5 text-sm text-muted-foreground">
            目前暫無已發布文章，請稍後再回來看看。
          </p>
        ) : (
          <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {posts.map((post) => (
              <article key={post.id} className="flex h-full overflow-hidden rounded-md border bg-card">
                <Link href={`/blog/${post.slug}`} className="flex w-full flex-col">
                  {post.coverImageUrl ? (
                    <img
                      src={post.coverImageUrl}
                      alt={post.title}
                      className="h-48 w-full bg-muted object-cover"
                    />
                  ) : null}
                  <div className="flex flex-1 flex-col p-5">
                    <p className="text-xs text-muted-foreground">
                      {formatBlogDate(post.publishedAt)}
                    </p>
                    <h2 className="mt-2 text-xl font-semibold transition-colors hover:text-primary">
                      {post.title}
                    </h2>
                    {post.excerpt ? (
                      <p className="mt-3 line-clamp-3 text-sm leading-6 text-muted-foreground">
                        {post.excerpt}
                      </p>
                    ) : null}
                    <div className="mt-auto pt-5">
                      <Button asChild size="sm" variant="outline">
                        <span>閱讀更多</span>
                      </Button>
                    </div>
                  </div>
                </Link>
              </article>
            ))}
          </section>
        )}
      </section>
    </StorefrontShell>
  );
}
