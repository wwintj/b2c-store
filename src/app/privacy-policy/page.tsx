import { LegalPageContent } from "@/components/storefront/legal-page-content";
import { buildLegalPageMetadata } from "@/lib/settings/legal-pages-metadata";

export function generateMetadata() {
  return buildLegalPageMetadata("privacyPolicy", "zh");
}

export default function PrivacyPolicyPage() {
  return <LegalPageContent pageKey="privacyPolicy" locale="zh" />;
}
