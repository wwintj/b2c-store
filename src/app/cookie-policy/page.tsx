import { LegalPageContent } from "@/components/storefront/legal-page-content";
import { buildLegalPageMetadata } from "@/lib/settings/legal-pages-metadata";

export function generateMetadata() {
  return buildLegalPageMetadata("cookiePolicy", "zh");
}

export default function CookiePolicyPage() {
  return <LegalPageContent pageKey="cookiePolicy" locale="zh" />;
}
