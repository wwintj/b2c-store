import { StorefrontShell } from "@/components/storefront-shell";
import { ProductsContent } from "@/components/storefront/products-content";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export function generateMetadata() {
  return buildPageMetadata({
    locale: "zh",
    path: "/products",
    title: "產品",
    description: "瀏覽我們的產品目錄。"
  });
}

export default async function ProductsPage({
  searchParams
}: {
  searchParams: Promise<{ category?: string; page?: string; q?: string }>;
}) {
  const params = await searchParams;

  return (
    <StorefrontShell locale="zh">
      <ProductsContent locale="zh" searchParams={params} />
    </StorefrontShell>
  );
}
