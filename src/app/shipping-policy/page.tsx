import { PolicyPageContent } from "@/components/storefront/policy-page-content";
import { buildPolicyPageMetadata } from "@/lib/content/policy-metadata";

export function generateMetadata() {
  return buildPolicyPageMetadata("shipping-policy", "zh");
}

export default function ShippingPolicyPage() {
  return <PolicyPageContent pageKey="shipping-policy" locale="zh" />;
}
