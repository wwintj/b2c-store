import { StorefrontShell } from "@/components/storefront-shell";
import { ProductsContent } from "@/components/storefront/products-content";
import type { Locale } from "@/i18n/routing";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function LocalizedProductsPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ category?: string; page?: string; q?: string; sort?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);

  return (
    <StorefrontShell locale={locale as Locale}>
      <ProductsContent locale={locale as Locale} searchParams={query} />
    </StorefrontShell>
  );
}
