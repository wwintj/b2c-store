import { BlogContent } from "@/components/storefront/page-content";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export function generateMetadata() {
  return buildPageMetadata({
    locale: "zh",
    path: "/blog",
    title: "部落格",
    description: "閱讀我們最新的文章、產品筆記與更新內容。"
  });
}

export default function BlogPage() {
  return <BlogContent />;
}
