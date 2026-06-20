import { BlogTagArchiveContent } from "@/components/storefront/page-content";
import type { Locale } from "@/i18n/routing";
import { buildBlogArchiveMetadata } from "@/lib/blog-archive-metadata";

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  return buildBlogArchiveMetadata("tag", slug, locale as Locale);
}

export default async function LocalizedBlogTagArchivePage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  return <BlogTagArchiveContent slug={slug} locale={locale as Locale} />;
}
