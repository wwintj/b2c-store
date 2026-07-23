import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { StorefrontShell } from "@/components/storefront-shell";
import { ProductsContent } from "@/components/storefront/products-content";
import { resolveActiveCategoryBySlug } from "@/lib/catalog";
import { categoryLocalizedPath } from "@/lib/category-localized-slug";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata({
  params,
  searchParams
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string; q?: string }>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const resolution = await resolveActiveCategoryBySlug(slug, "zh");

  if (!resolution) {
    return buildPageMetadata({
      locale: "zh",
      path: "/products",
      title: "产品",
      description: "浏览我们的产品目录。",
      noIndex: true
    });
  }
  const category = resolution.category;

  const t = await getTranslations({ locale: "zh", namespace: "products" });

  return buildPageMetadata({
    locale: "zh",
    path: categoryLocalizedPath(category.slug),
    title: category.seoTitle || category.name,
    description: category.seoDescription || category.description || t("categoryDescriptionFallback"),
    localizedPaths: resolution.localizedPaths,
    hrefLangByLocale: { zh: "zh-CN" },
    noIndex: Boolean(query.q?.trim() || (Number(query.page) || 1) > 1)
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
  const resolution = await resolveActiveCategoryBySlug(slug, "zh");

  if (!resolution) {
    notFound();
  }
  if (resolution.shouldRedirect) {
    permanentRedirect(categoryLocalizedPath(resolution.canonicalSlug));
  }
  const category = resolution.category;
  const alternateLocalePaths = Object.fromEntries(Object.entries(resolution.localizedPaths).map(([targetLocale, path]) => [
    targetLocale,
    localePathFor(path, targetLocale as Locale)
  ])) as Partial<Record<Locale, string>>;

  return (
    <StorefrontShell locale="zh" alternateLocalePaths={alternateLocalePaths}>
      <ProductsContent
        locale="zh"
        searchParams={query}
        fixedCategorySlug={category.slug}
        categoryUrlMode="dedicated"
      />
    </StorefrontShell>
  );
}
