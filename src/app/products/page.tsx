import { StorefrontShell } from "@/components/storefront-shell";
import { ProductsContent } from "@/components/storefront/products-content";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function ProductsPage({
  searchParams
}: {
  searchParams: Promise<{ category?: string; page?: string; q?: string; sort?: string }>;
}) {
  const params = await searchParams;

  return (
    <StorefrontShell locale="zh">
      <ProductsContent locale="zh" searchParams={params} />
    </StorefrontShell>
  );
}
