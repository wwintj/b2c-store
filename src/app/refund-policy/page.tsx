import { PolicyPageContent, getPolicyPage } from "@/components/storefront/policy-page-content";
import { buildPageMetadata } from "@/lib/seo/metadata";

export function generateMetadata() {
  const page = getPolicyPage("refund-policy");
  return buildPageMetadata({
    locale: "zh",
    path: "/refund-policy",
    title: page.title,
    description: page.description
  });
}

export default function RefundPolicyPage() {
  return <PolicyPageContent pageKey="refund-policy" locale="zh" />;
}
