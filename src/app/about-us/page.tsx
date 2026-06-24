import { AboutUsContent } from "@/components/storefront/page-content";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { getAboutPageSettings } from "@/lib/settings/about-settings";

export async function generateMetadata() {
  const settings = await getAboutPageSettings();
  return buildPageMetadata({
    locale: "zh",
    path: "/about-us",
    title: settings?.seo.title || "關於我們",
    description: settings?.seo.description || "了解我們的品牌、使命與產品選品理念。"
  });
}

export default function AboutUsPage() {
  return <AboutUsContent />;
}
