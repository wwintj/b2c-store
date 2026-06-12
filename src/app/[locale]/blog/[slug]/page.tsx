import { BlogPostContent } from "@/components/storefront/page-content";
import { generateMetadata } from "@/app/blog/[slug]/page";
import type { Locale } from "@/i18n/routing";

export { generateMetadata };

export default async function LocalizedBlogPostPage({
  params
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  return <BlogPostContent slug={slug} locale={locale as Locale} />;
}
