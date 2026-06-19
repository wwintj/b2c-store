import { PolicyPageContent } from "@/components/storefront/policy-page-content";
import { buildPolicyPageMetadata } from "@/lib/content/policy-metadata";

export function generateMetadata() {
  return buildPolicyPageMetadata("payment-policy", "zh");
}

export default function PaymentPolicyPage() {
  return <PolicyPageContent pageKey="payment-policy" locale="zh" />;
}
