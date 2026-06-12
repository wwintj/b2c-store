import type { Metadata } from "next";
import { ContactUsContent } from "@/components/storefront/page-content";

export const metadata: Metadata = {
  title: "聯絡我們 | B2C Store",
  description: "聯絡 B2C Store，詢問產品、服務或支援相關問題。"
};

export default function ContactUsPage() {
  return <ContactUsContent />;
}
