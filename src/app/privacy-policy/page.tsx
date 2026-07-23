import { PolicyPageContent } from "@/components/storefront/policy-page-content";
import { buildPolicyPageMetadata } from "@/lib/content/policy-metadata";

export function generateMetadata() {
  return buildPolicyPageMetadata("privacy-policy", "zh");
}

export default function PrivacyPolicyPage() {
  return <PolicyPageContent pageKey="privacy-policy" locale="zh" />;
}
