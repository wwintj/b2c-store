import { StorefrontShell } from "@/components/storefront-shell";
import { ProductsContent } from "@/components/storefront/products-content";
import { getActiveCategoryBySlug } from "@/lib/catalog";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { categoryLocalizedPath } from "@/lib/category-localized-slug";
import { getTranslations } from "next-intl/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata({
  searchParams
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const query = await searchParams;
  const categorySlug = query.category?.trim();

  if (categorySlug) {
    const category = await getActiveCategoryBySlug(categorySlug, "zh");

    if (category) {
      const t = await getTranslations({ locale: "zh", namespace: "products" });

      return buildPageMetadata({
        locale: "zh",
        path: categoryLocalizedPath(category.slug),
        title: category.seoTitle || category.name,
        description: category.seoDescription || category.description || t("categoryDescriptionFallback"),
        localizedPaths: category.localizedPaths,
        hrefLangByLocale: { zh: "zh-CN" }
      });
    }
  }

  return buildPageMetadata({
    locale: "zh",
    path: "/products",
    title: "產品",
    description: "瀏覽我們的產品目錄。"
  });
}

export default async function ProductsPage({
  searchParams
}: {
  searchParams: Promise<{ category?: string; page?: string; q?: string }>;
}) {
  const params = await searchParams;

  return (
    <StorefrontShell locale="zh">
      <ProductsContent locale="zh" searchParams={params} />
    </StorefrontShell>
  );
}
