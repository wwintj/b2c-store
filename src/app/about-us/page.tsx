import { AboutUsContent } from "@/components/storefront/page-content";
import { buildPageMetadata } from "@/lib/seo/metadata";

export function generateMetadata() {
  return buildPageMetadata({
    locale: "zh",
    path: "/about-us",
    title: "關於我們",
    description: "了解我們的品牌、使命與產品選品理念。"
  });
}

export default function AboutUsPage() {
  return <AboutUsContent />;
}
