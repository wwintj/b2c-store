import { ProductDetailContent } from "@/components/storefront/product-detail-content";
import { StorefrontShell } from "@/components/storefront-shell";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function ProductDetailPage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return (
    <StorefrontShell locale="zh">
      <ProductDetailContent locale="zh" slug={slug} />
    </StorefrontShell>
  );
}
