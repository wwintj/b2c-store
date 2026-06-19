import { PolicyPageContent } from "@/components/storefront/policy-page-content";
import type { Locale } from "@/i18n/routing";
import { buildPolicyPageMetadata } from "@/lib/content/policy-metadata";

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const currentLocale = locale as Locale;
  return buildPolicyPageMetadata("payment-policy", currentLocale);
}

export default async function LocalizedPaymentPolicyPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return <PolicyPageContent pageKey="payment-policy" locale={locale as Locale} />;
}
