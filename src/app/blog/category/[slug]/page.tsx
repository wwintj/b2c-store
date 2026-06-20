import { BlogCategoryArchiveContent } from "@/components/storefront/page-content";
import { buildBlogArchiveMetadata } from "@/lib/blog-archive-metadata";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return buildBlogArchiveMetadata("category", slug, "zh");
}

export default async function BlogCategoryArchivePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <BlogCategoryArchiveContent slug={slug} />;
}
