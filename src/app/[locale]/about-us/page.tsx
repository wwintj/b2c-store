import { AboutUsContent } from "@/components/storefront/page-content";
import type { Locale } from "@/i18n/routing";
import { buildAboutPageMetadata } from "@/lib/settings/about-page-metadata";

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return buildAboutPageMetadata(locale as Locale);
}

export default async function LocalizedAboutUsPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return <AboutUsContent locale={locale as Locale} />;
}
