import { PolicyPageContent, getPolicyPage } from "@/components/storefront/policy-page-content";
import { buildPageMetadata } from "@/lib/seo/metadata";

export function generateMetadata() {
  const page = getPolicyPage("shipping-policy");
  return buildPageMetadata({
    locale: "zh",
    path: "/shipping-policy",
    title: page.title,
    description: page.description
  });
}

export default function ShippingPolicyPage() {
  return <PolicyPageContent pageKey="shipping-policy" locale="zh" />;
}
