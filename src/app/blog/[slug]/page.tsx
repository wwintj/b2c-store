import { unstable_noStore as noStore } from "next/cache";
import { BlogPostContent } from "@/components/storefront/page-content";
import { buildBlogPostMetadata } from "@/lib/blog-post-seo";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  noStore();

  const { slug } = await params;
  return buildBlogPostMetadata({ slug, locale: "zh", fallbackTitle: "部落格" });
}

export default async function BlogPostPage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <BlogPostContent slug={slug} />;
}
