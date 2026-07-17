import { ContactUsContent } from "@/components/storefront/page-content";
import { readProductContextFromSearchParams } from "@/lib/contact-product-context";
import { buildPageMetadata } from "@/lib/seo/metadata";

export function generateMetadata() {
  return buildPageMetadata({
    locale: "zh",
    path: "/contact-us",
    title: "聯絡我們",
    description: "聯絡我們，詢問產品、服務或支援相關問題。"
  });
}

export default async function ContactUsPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const productContext = readProductContextFromSearchParams(await searchParams);
  return <ContactUsContent productContext={productContext} />;
}
