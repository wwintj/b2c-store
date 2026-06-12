import type { Metadata } from "next";
import { AboutUsContent } from "@/components/storefront/page-content";

export const metadata: Metadata = {
  title: "關於我們 | B2C Store",
  description: "了解 B2C Store 的品牌定位、使命與產品選品理念。"
};

export default function AboutUsPage() {
  return <AboutUsContent />;
}
