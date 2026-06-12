/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import { notFound } from "next/navigation";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import {
  formatBlogDate,
  getPublishedBlogPostBySlug,
  renderBlogContentBlocks
} from "@/lib/blog";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata({
  params
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  noStore();

  const { slug } = await params;
  const post = await getPublishedBlogPostBySlug(slug);

  if (!post) {
    return {
      title: "文章未找到 | B2C Store"
    };
  }

  return {
    title: post.seoTitle || post.title,
    description: post.seoDescription || post.excerpt || undefined
  };
}

export default async function BlogPostPage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  noStore();

  const { slug } = await params;
  const post = await getPublishedBlogPostBySlug(slug);

  if (!post) {
    notFound();
  }

  const contentBlocks = renderBlogContentBlocks(post.content);

  return (
    <StorefrontShell>
      <article className="min-h-[calc(100vh-13rem)] py-12">
        <div className="max-w-3xl">
          <Button asChild variant="outline" size="sm">
            <Link href="/blog">返回部落格</Link>
          </Button>

          {post.coverImageUrl ? (
            <img
              src={post.coverImageUrl}
              alt={post.title}
              className="mt-6 max-h-[420px] w-full rounded-md border bg-muted object-cover"
            />
          ) : null}

          <header className="mt-8 space-y-4">
            <p className="text-sm text-muted-foreground">
              {formatBlogDate(post.publishedAt)}
            </p>
            <h1 className="text-4xl font-semibold leading-tight">{post.title}</h1>
            {post.excerpt ? (
              <p className="text-lg leading-8 text-muted-foreground">{post.excerpt}</p>
            ) : null}
          </header>

          <div className="mt-8 space-y-6 text-base leading-8 text-foreground">
            {contentBlocks.map((block, index) =>
              block.type === "image" ? (
                <img
                  key={`${block.src}-${index}`}
                  src={block.src}
                  alt={block.alt}
                  className="w-full rounded-md border bg-muted object-contain"
                />
              ) : (
                <p key={`${block.text}-${index}`} className="whitespace-pre-line">
                  {block.text}
                </p>
              )
            )}
          </div>
        </div>
      </article>
    </StorefrontShell>
  );
}
