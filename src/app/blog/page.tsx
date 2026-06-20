import { BlogContent } from "@/components/storefront/page-content";
import { getBlogSeoForLocale, getBlogSettings } from "@/lib/blog-settings";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata() {
  const settings = await getBlogSettings();
  const seo = getBlogSeoForLocale(settings, "zh");
  return buildPageMetadata({
    locale: "zh",
    path: "/blog",
    title: seo.title || "部落格",
    description: seo.metaDescription || "閱讀我們最新的文章、產品筆記與更新內容。",
    image: seo.ogImage,
    keywords: seo.focusKeyword ? [seo.focusKeyword] : undefined,
    openGraphTitle: seo.ogTitle || undefined,
    openGraphDescription: seo.ogDescription || undefined
  });
}

export default function BlogPage() {
  return <BlogContent />;
}
