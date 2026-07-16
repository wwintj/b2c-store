import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { StorefrontShell } from "@/components/storefront-shell";
import { ProductsContent } from "@/components/storefront/products-content";
import { isLocale, type Locale } from "@/i18n/routing";
import { getActiveCategoryBySlug } from "@/lib/catalog";
import { buildPageMetadata } from "@/lib/seo/metadata";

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
  params
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const currentLocale = isLocale(locale) ? locale : "zh";
  const category = await getActiveCategoryBySlug(slug, currentLocale);

  if (!category) {
    const text = copy[currentLocale] ?? copy.en;

    return buildPageMetadata({
      locale: currentLocale,
      path: "/products",
      title: text.title,
      description: text.description
    });
  }

  const t = await getTranslations({ locale: currentLocale, namespace: "products" });

  return buildPageMetadata({
    locale: currentLocale,
    path: `/products/category/${encodeURIComponent(category.slug)}`,
    title: category.seoTitle || category.name,
    description: category.seoDescription || category.description || t("categoryDescriptionFallback")
  });
}

export default async function LocalizedProductsCategoryPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ page?: string; q?: string }>;
}) {
  const [{ locale, slug }, query] = await Promise.all([params, searchParams]);

  if (!isLocale(locale)) {
    notFound();
  }

  const category = await getActiveCategoryBySlug(slug, locale);

  if (!category) {
    notFound();
  }

  return (
    <StorefrontShell locale={locale}>
      <ProductsContent
        locale={locale}
        searchParams={query}
        fixedCategorySlug={category.slug}
        categoryUrlMode="dedicated"
      />
    </StorefrontShell>
  );
}
