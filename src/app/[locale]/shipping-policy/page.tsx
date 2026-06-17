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
  const page = getPolicyPage("shipping-policy");
  return buildPageMetadata({
    locale: currentLocale,
    path: "/shipping-policy",
    title: page.title,
    description: page.description
  });
}

export default async function LocalizedShippingPolicyPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return <PolicyPageContent pageKey="shipping-policy" locale={locale as Locale} />;
}
