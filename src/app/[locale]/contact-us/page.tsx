import { ContactUsContent } from "@/components/storefront/page-content";
import type { Locale } from "@/i18n/routing";

export default async function LocalizedContactUsPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return <ContactUsContent locale={locale as Locale} />;
}
