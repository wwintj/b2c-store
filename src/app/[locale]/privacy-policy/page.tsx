import { LegalPageContent } from "@/components/storefront/legal-page-content";
import type { Locale } from "@/i18n/routing";
import { buildLegalPageMetadata } from "@/lib/settings/legal-pages-metadata";

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const currentLocale = locale as Locale;
  return buildLegalPageMetadata("privacyPolicy", currentLocale);
}

export default async function LocalizedPrivacyPolicyPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return <LegalPageContent pageKey="privacyPolicy" locale={locale as Locale} />;
}
