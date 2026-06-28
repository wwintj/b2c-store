import { ProductDetailContent } from "@/components/storefront/product-detail-content";
import { StorefrontShell } from "@/components/storefront-shell";
import { getActiveProductBySlug } from "@/lib/catalog";
import { buildPageMetadata, getSeoSiteDefaults, truncateSeoDescription } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [product, defaults] = await Promise.all([
    getActiveProductBySlug(slug, "zh"),
    getSeoSiteDefaults()
  ]);

  if (!product) {
    return buildPageMetadata({
      locale: "zh",
      path: `/products/${slug}`,
      title: "產品",
      description: defaults.description
    });
  }

  return buildPageMetadata({
    locale: "zh",
    path: `/products/${product.slug}`,
    title: product.seoTitle || product.title || "產品",
    description: truncateSeoDescription(product.seoDescription || product.shortDescription || product.description || defaults.description),
    image: product.seoOgImage || product.imageUrl
  });
}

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
