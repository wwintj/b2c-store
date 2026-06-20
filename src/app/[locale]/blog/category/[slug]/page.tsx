import { BlogCategoryArchiveContent } from "@/components/storefront/page-content";
import type { Locale } from "@/i18n/routing";
import { buildBlogArchiveMetadata } from "@/lib/blog-archive-metadata";

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  return buildBlogArchiveMetadata("category", slug, locale as Locale);
}

export default async function LocalizedBlogCategoryArchivePage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  return <BlogCategoryArchiveContent slug={slug} locale={locale as Locale} />;
}
