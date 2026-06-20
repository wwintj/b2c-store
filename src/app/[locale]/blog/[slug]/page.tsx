import { BlogPostContent } from "@/components/storefront/page-content";
import type { Locale } from "@/i18n/routing";
import { getPublishedBlogPostBySlug } from "@/lib/blog";
import { getBlogSettings } from "@/lib/blog-settings";
import { buildPageMetadata, getSeoSiteDefaults, truncateSeoDescription } from "@/lib/seo/metadata";

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const currentLocale = locale as Locale;
  const [post, defaults, blogSettings] = await Promise.all([
    getPublishedBlogPostBySlug(slug, currentLocale),
    getSeoSiteDefaults(),
    getBlogSettings()
  ]);

  if (!post) {
    return buildPageMetadata({
      locale: currentLocale,
      path: `/blog/${slug}`,
      title: "Blog",
      description: defaults.description
    });
  }

  return buildPageMetadata({
    locale: currentLocale,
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

export default async function LocalizedBlogPostPage({
  params
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  return <BlogPostContent slug={slug} locale={locale as Locale} />;
}
