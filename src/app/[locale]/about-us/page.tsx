import { AboutUsContent } from "@/components/storefront/page-content";
import type { Locale } from "@/i18n/routing";

export default async function LocalizedAboutUsPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return <AboutUsContent locale={locale as Locale} />;
}
