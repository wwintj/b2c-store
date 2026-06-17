import { StorefrontShell } from "@/components/storefront-shell";
import { FaqContent, faqPageCopy } from "@/components/storefront/faq-content";
import type { Locale } from "@/i18n/routing";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const currentLocale = locale as Locale;
  const text = faqPageCopy[currentLocale] ?? faqPageCopy.en;

  return buildPageMetadata({
    locale: currentLocale,
    path: "/faq",
    title: text.title,
    description: text.description
  });
}

export default async function LocalizedFaqPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const currentLocale = locale as Locale;

  return (
    <StorefrontShell locale={currentLocale}>
      <FaqContent locale={currentLocale} />
    </StorefrontShell>
  );
}
