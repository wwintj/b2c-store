import { PolicyPageContent, getPolicyPage } from "@/components/storefront/policy-page-content";
import { buildPageMetadata } from "@/lib/seo/metadata";

export function generateMetadata() {
  const page = getPolicyPage("payment-policy");
  return buildPageMetadata({
    locale: "zh",
    path: "/payment-policy",
    title: page.title,
    description: page.description
  });
}

export default function PaymentPolicyPage() {
  return <PolicyPageContent pageKey="payment-policy" locale="zh" />;
}
