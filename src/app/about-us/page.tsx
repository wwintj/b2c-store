import { AboutUsContent } from "@/components/storefront/page-content";
import { buildAboutPageMetadata } from "@/lib/settings/about-page-metadata";

export async function generateMetadata() {
  return buildAboutPageMetadata("zh");
}

export default function AboutUsPage() {
  return <AboutUsContent />;
}
