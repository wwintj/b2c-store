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
  searchParams: Promise<{ category?: string; page?: string; q?: string }>;
}) {
  const query = await searchParams;
  const categorySlug = query.category?.trim();
  const filteredView = Boolean(query.q?.trim() || (Number(query.page) || 1) > 1);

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
        hrefLangByLocale: { zh: "zh-CN" },
        noIndex: filteredView
      });
    }
  }

  return buildPageMetadata({
    locale: "zh",
    path: "/products",
    title: "产品",
    description: "浏览我们的产品目录。",
    noIndex: Boolean(categorySlug || filteredView)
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
