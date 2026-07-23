import { PolicyPageContent } from "@/components/storefront/policy-page-content";
import type { Locale } from "@/i18n/routing";
import { buildPolicyPageMetadata } from "@/lib/content/policy-metadata";

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return buildPolicyPageMetadata("cookie-policy", locale as Locale);
}

export default async function LocalizedCookiePolicyPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return <PolicyPageContent pageKey="cookie-policy" locale={locale as Locale} />;
}
