import { StorefrontShell } from "@/components/storefront-shell";
import { FaqContent } from "@/components/storefront/faq-content";
import type { Locale } from "@/i18n/routing";
import { buildFaqPageMetadata } from "@/lib/seo/faq-metadata";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return buildFaqPageMetadata(locale as Locale);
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
