import { ProductDetailContent } from "@/components/storefront/product-detail-content";
import { StorefrontShell } from "@/components/storefront-shell";
import type { Locale } from "@/i18n/routing";

export const dynamic = "force-dynamic";
export const revalidate = 0;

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
