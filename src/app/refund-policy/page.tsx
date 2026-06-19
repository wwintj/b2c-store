import { PolicyPageContent } from "@/components/storefront/policy-page-content";
import { buildPolicyPageMetadata } from "@/lib/content/policy-metadata";

export function generateMetadata() {
  return buildPolicyPageMetadata("refund-policy", "zh");
}

export default function RefundPolicyPage() {
  return <PolicyPageContent pageKey="refund-policy" locale="zh" />;
}
