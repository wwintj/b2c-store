import { ProductDetailContent } from "@/components/storefront/product-detail-content";
import { StorefrontShell } from "@/components/storefront-shell";
import { permanentRedirect } from "next/navigation";
import { resolveActiveProductBySlug } from "@/lib/catalog";
import { buildPageMetadata, getSeoSiteDefaults, truncateSeoDescription } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [resolution, defaults] = await Promise.all([
    resolveActiveProductBySlug(slug, "zh"),
    getSeoSiteDefaults()
  ]);

  if (!resolution) {
    return buildPageMetadata({
      locale: "zh",
      path: `/products/${slug}`,
      title: "产品",
      description: defaults.description,
      noIndex: true
    });
  }
  const product = resolution.product;

  return buildPageMetadata({
    locale: "zh",
    path: `/products/${product.slug}`,
    title: product.seoTitle || product.title || "产品",
    description: truncateSeoDescription(product.seoDescription || product.shortDescription || product.description || defaults.description),
    image: product.seoOgImage || product.imageUrl,
    openGraphImageAlt: product.images[0]?.alt || product.title,
    localizedPaths: resolution.localizedPaths,
    hrefLangByLocale: { zh: "zh-CN" },
    noIndex: !resolution.indexable
  });
}

export default async function ProductDetailPage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const resolution = await resolveActiveProductBySlug(slug, "zh");
  if (resolution?.shouldRedirect) {
    permanentRedirect(`/products/${resolution.canonicalSlug}`);
  }

  return (
    <StorefrontShell locale="zh">
      <ProductDetailContent locale="zh" slug={resolution?.canonicalSlug ?? slug} />
    </StorefrontShell>
  );
}
