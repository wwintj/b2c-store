import { ProductDetailContent } from "@/components/storefront/product-detail-content";
import { StorefrontShell } from "@/components/storefront-shell";
import type { Locale } from "@/i18n/routing";
import { getActiveProductBySlug } from "@/lib/catalog";
import { buildPageMetadata, getSeoSiteDefaults, truncateSeoDescription } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const currentLocale = locale as Locale;
  const [product, defaults] = await Promise.all([
    getActiveProductBySlug(slug, currentLocale),
    getSeoSiteDefaults()
  ]);

  if (!product) {
    return buildPageMetadata({
      locale: currentLocale,
      path: `/products/${slug}`,
      title: "Product",
      description: defaults.description
    });
  }

  return buildPageMetadata({
    locale: currentLocale,
    path: `/products/${product.slug}`,
    title: product.seoTitle || product.title || "Product",
    description: truncateSeoDescription(product.seoDescription || product.shortDescription || product.description || defaults.description),
    image: product.seoOgImage || product.imageUrl
  });
}

export default async function LocalizedProductDetailPage({
  params
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;

  return (
    <StorefrontShell locale={locale as Locale}>
      <ProductDetailContent locale={locale as Locale} slug={slug} />
    </StorefrontShell>
  );
}
