import { PolicyPageContent, getPolicyPage } from "@/components/storefront/policy-page-content";
import { buildPageMetadata } from "@/lib/seo/metadata";

export function generateMetadata() {
  const page = getPolicyPage("terms-of-service");
  return buildPageMetadata({
    locale: "zh",
    path: "/terms-of-service",
    title: page.title,
    description: page.description
  });
}

export default function TermsOfServicePage() {
  return <PolicyPageContent pageKey="terms-of-service" locale="zh" />;
}
