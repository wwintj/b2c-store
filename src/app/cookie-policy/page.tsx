import { PolicyPageContent } from "@/components/storefront/policy-page-content";
import { buildPolicyPageMetadata } from "@/lib/content/policy-metadata";

export function generateMetadata() {
  return buildPolicyPageMetadata("cookie-policy", "zh");
}

export default function CookiePolicyPage() {
  return <PolicyPageContent pageKey="cookie-policy" locale="zh" />;
}
