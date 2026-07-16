import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { StorefrontShell } from "@/components/storefront-shell";
import { ProductsContent } from "@/components/storefront/products-content";
import { getActiveCategoryBySlug } from "@/lib/catalog";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const category = await getActiveCategoryBySlug(slug, "zh");

  if (!category) {
    return buildPageMetadata({
      locale: "zh",
      path: "/products",
      title: "產品",
      description: "瀏覽我們的產品目錄。"
    });
  }

  const t = await getTranslations({ locale: "zh", namespace: "products" });

  return buildPageMetadata({
    locale: "zh",
    path: `/products/category/${encodeURIComponent(category.slug)}`,
    title: category.seoTitle || category.name,
    description: category.seoDescription || category.description || t("categoryDescriptionFallback")
  });
}

export default async function ProductsCategoryPage({
  params,
  searchParams
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string; q?: string }>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const category = await getActiveCategoryBySlug(slug, "zh");

  if (!category) {
    notFound();
  }

  return (
    <StorefrontShell locale="zh">
      <ProductsContent
        locale="zh"
        searchParams={query}
        fixedCategorySlug={category.slug}
        categoryUrlMode="dedicated"
      />
    </StorefrontShell>
  );
}
