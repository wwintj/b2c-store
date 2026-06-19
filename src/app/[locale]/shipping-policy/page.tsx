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
  return buildPolicyPageMetadata("shipping-policy", currentLocale);
}

export default async function LocalizedShippingPolicyPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return <PolicyPageContent pageKey="shipping-policy" locale={locale as Locale} />;
}
