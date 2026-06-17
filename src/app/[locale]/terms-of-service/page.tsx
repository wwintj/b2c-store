import { PolicyPageContent, getPolicyPage } from "@/components/storefront/policy-page-content";
import type { Locale } from "@/i18n/routing";
import { buildPageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const currentLocale = locale as Locale;
  const page = getPolicyPage("terms-of-service");
  return buildPageMetadata({
    locale: currentLocale,
    path: "/terms-of-service",
    title: page.title,
    description: page.description
  });
}

export default async function LocalizedTermsOfServicePage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return <PolicyPageContent pageKey="terms-of-service" locale={locale as Locale} />;
}
