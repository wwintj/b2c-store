import { BlogPostContent } from "@/components/storefront/page-content";
import type { Locale } from "@/i18n/routing";
import { buildBlogPostMetadata } from "@/lib/blog-post-seo";

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  return buildBlogPostMetadata({ slug, locale: locale as Locale, fallbackTitle: "Blog" });
}

export default async function LocalizedBlogPostPage({
  params
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  return <BlogPostContent slug={slug} locale={locale as Locale} />;
}
