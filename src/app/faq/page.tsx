import { StorefrontShell } from "@/components/storefront-shell";
import { FaqContent, faqPageCopy } from "@/components/storefront/faq-content";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export function generateMetadata() {
  const text = faqPageCopy.zh;
  return buildPageMetadata({
    locale: "zh",
    path: "/faq",
    title: text.title,
    description: text.description
  });
}

export default function FaqPage() {
  return (
    <StorefrontShell locale="zh">
      <FaqContent locale="zh" />
    </StorefrontShell>
  );
}
