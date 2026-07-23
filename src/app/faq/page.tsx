import { StorefrontShell } from "@/components/storefront-shell";
import { FaqContent } from "@/components/storefront/faq-content";
import { buildFaqPageMetadata } from "@/lib/seo/faq-metadata";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export function generateMetadata() {
  return buildFaqPageMetadata("zh");
}

export default function FaqPage() {
  return (
    <StorefrontShell locale="zh">
      <FaqContent locale="zh" />
    </StorefrontShell>
  );
}
