import { PolicyPageContent } from "@/components/storefront/policy-page-content";
import { buildPolicyPageMetadata } from "@/lib/content/policy-metadata";

export function generateMetadata() {
  return buildPolicyPageMetadata("terms-of-service", "zh");
}

export default function TermsOfServicePage() {
  return <PolicyPageContent pageKey="terms-of-service" locale="zh" />;
}
