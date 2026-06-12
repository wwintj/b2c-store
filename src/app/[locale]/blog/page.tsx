import { BlogContent } from "@/components/storefront/page-content";
import type { Locale } from "@/i18n/routing";

export default async function LocalizedBlogPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return <BlogContent locale={locale as Locale} />;
}
