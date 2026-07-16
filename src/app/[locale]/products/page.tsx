import { StorefrontShell } from "@/components/storefront-shell";
import { ProductsContent } from "@/components/storefront/products-content";
import type { Locale } from "@/i18n/routing";
import { getActiveCategoryBySlug } from "@/lib/catalog";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { getTranslations } from "next-intl/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const copy: Record<Locale, { title: string; description: string }> = {
  zh: { title: "產品", description: "瀏覽我們的產品目錄。" },
  en: { title: "Products", description: "Browse our product catalog." },
  es: { title: "Productos", description: "Explora nuestro catálogo de productos." },
  fr: { title: "Produits", description: "Parcourez notre catalogue de produits." },
  ru: { title: "Товары", description: "Просмотрите наш каталог товаров." },
  ar: { title: "المنتجات", description: "تصفح كتالوج منتجاتنا." }
};

export async function generateMetadata({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ category?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  const currentLocale = locale as Locale;
  const text = copy[currentLocale] ?? copy.en;
  const categorySlug = query.category?.trim();

  if (categorySlug) {
    const category = await getActiveCategoryBySlug(categorySlug, currentLocale);

    if (category) {
      const t = await getTranslations({ locale: currentLocale, namespace: "products" });

      return buildPageMetadata({
        locale: currentLocale,
        path: `/products?category=${encodeURIComponent(category.slug)}`,
        title: category.seoTitle || category.name,
        description: category.seoDescription || category.description || t("categoryDescriptionFallback")
      });
    }
  }

  return buildPageMetadata({
    locale: currentLocale,
    path: "/products",
    title: text.title,
    description: text.description
  });
}

export default async function LocalizedProductsPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ category?: string; page?: string; q?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);

  return (
    <StorefrontShell locale={locale as Locale}>
      <ProductsContent locale={locale as Locale} searchParams={query} />
    </StorefrontShell>
  );
}
