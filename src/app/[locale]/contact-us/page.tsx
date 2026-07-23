import { ContactUsContent } from "@/components/storefront/page-content";
import type { Locale } from "@/i18n/routing";
import { readProductContextFromSearchParams } from "@/lib/contact-product-context";
import { buildContactPageMetadata } from "@/lib/settings/contact-page-metadata";

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return buildContactPageMetadata(locale as Locale);
}

export default async function LocalizedContactUsPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  const productContext = readProductContextFromSearchParams(await searchParams);
  return <ContactUsContent locale={locale as Locale} productContext={productContext} />;
}
