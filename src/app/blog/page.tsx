import type { Metadata } from "next";
import { BlogContent } from "@/components/storefront/page-content";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "部落格 | B2C Store",
  description: "B2C Store 的文章、產品筆記與更新內容。"
};

export default function BlogPage() {
  return <BlogContent />;
}
