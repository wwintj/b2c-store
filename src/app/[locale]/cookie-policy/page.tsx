import { LegalPageContent } from "@/components/storefront/legal-page-content";
import type { Locale } from "@/i18n/routing";
import { buildLegalPageMetadata } from "@/lib/settings/legal-pages-metadata";

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return buildLegalPageMetadata("cookiePolicy", locale as Locale);
}

export default async function LocalizedCookiePolicyPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return <LegalPageContent pageKey="cookiePolicy" locale={locale as Locale} />;
}
