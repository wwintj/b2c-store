import { ContactUsContent } from "@/components/storefront/page-content";
import { readProductContextFromSearchParams } from "@/lib/contact-product-context";
import { buildContactPageMetadata } from "@/lib/settings/contact-page-metadata";

export function generateMetadata() { return buildContactPageMetadata("zh"); }

export default async function ContactUsPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const productContext = readProductContextFromSearchParams(await searchParams);
  return <ContactUsContent productContext={productContext} />;
}
