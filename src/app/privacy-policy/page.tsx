import { PolicyPageContent, getPolicyPage } from "@/components/storefront/policy-page-content";
import { buildPageMetadata } from "@/lib/seo/metadata";

export function generateMetadata() {
  const page = getPolicyPage("privacy-policy");
  return buildPageMetadata({
    locale: "zh",
    path: "/privacy-policy",
    title: page.title,
    description: page.description
  });
}

export default function PrivacyPolicyPage() {
  return <PolicyPageContent pageKey="privacy-policy" locale="zh" />;
}
