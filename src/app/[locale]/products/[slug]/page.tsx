import { ProductDetailContent } from "@/components/storefront/product-detail-content";
import { StorefrontShell } from "@/components/storefront-shell";
import { permanentRedirect } from "next/navigation";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { resolveActiveProductBySlug } from "@/lib/catalog";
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
  const [resolution, defaults] = await Promise.all([
    resolveActiveProductBySlug(slug, currentLocale),
    getSeoSiteDefaults()
  ]);

  if (!resolution) {
    return buildPageMetadata({
      locale: currentLocale,
      path: `/products/${slug}`,
      title: "Product",
      description: defaults.description,
      noIndex: true
    });
  }
  const product = resolution.product;

  return buildPageMetadata({
    locale: currentLocale,
    path: `/products/${product.slug}`,
    title: product.seoTitle || product.title || "Product",
    description: truncateSeoDescription(product.seoDescription || product.shortDescription || product.description || defaults.description),
    image: product.seoOgImage || product.imageUrl,
    openGraphImageAlt: product.images[0]?.alt || product.title,
    localizedPaths: resolution.localizedPaths,
    hrefLangByLocale: { zh: "zh-CN" },
    noIndex: !resolution.indexable
  });
}

export default async function LocalizedProductDetailPage({
  params
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const currentLocale = locale as Locale;
  const resolution = await resolveActiveProductBySlug(slug, currentLocale);
  if (resolution?.shouldRedirect) {
    permanentRedirect(localePathFor(`/products/${resolution.canonicalSlug}`, currentLocale));
  }

  return (
    <StorefrontShell locale={currentLocale}>
      <ProductDetailContent locale={currentLocale} slug={resolution?.canonicalSlug ?? slug} />
    </StorefrontShell>
  );
}
