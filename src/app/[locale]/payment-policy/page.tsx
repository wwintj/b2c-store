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
  const page = getPolicyPage("payment-policy");
  return buildPageMetadata({
    locale: currentLocale,
    path: "/payment-policy",
    title: page.title,
    description: page.description
  });
}

export default async function LocalizedPaymentPolicyPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return <PolicyPageContent pageKey="payment-policy" locale={locale as Locale} />;
}
