import { unstable_noStore as noStore } from "next/cache";
import { BlogPostContent } from "@/components/storefront/page-content";
import { getPublishedBlogPostBySlug } from "@/lib/blog";
import { getBlogSettings } from "@/lib/blog-settings";
import { buildPageMetadata, getSeoSiteDefaults, truncateSeoDescription } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  noStore();

  const { slug } = await params;
  const [post, defaults, blogSettings] = await Promise.all([
    getPublishedBlogPostBySlug(slug, "zh"),
    getSeoSiteDefaults(),
    getBlogSettings()
  ]);

  if (!post) {
    return buildPageMetadata({
      locale: "zh",
      path: `/blog/${slug}`,
      title: "部落格",
      description: defaults.description
    });
  }

  return buildPageMetadata({
    locale: "zh",
    path: `/blog/${post.slug}`,
    title: post.seoTitle || post.title,
    description: truncateSeoDescription(post.seoDescription || post.excerpt || post.content || defaults.description),
    image: post.ogImageUrl || post.coverImageUrl || blogSettings.defaults.defaultCoverImage,
    keywords: post.focusKeyword ? [post.focusKeyword] : undefined,
    openGraphTitle: post.ogTitle || undefined,
    openGraphDescription: post.ogDescription || undefined,
    type: "article"
  });
}

export default async function BlogPostPage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <BlogPostContent slug={slug} />;
}
