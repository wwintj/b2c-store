import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { StorefrontShell } from "@/components/storefront-shell";
import { ProductsContent } from "@/components/storefront/products-content";
import { isLocale, type Locale } from "@/i18n/routing";
import { localePathFor } from "@/i18n/locale-detection";
import { resolveActiveCategoryBySlug } from "@/lib/catalog";
import { categoryLocalizedPath } from "@/lib/category-localized-slug";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const copy: Record<Locale, { title: string; description: string }> = {
  zh: { title: "产品", description: "浏览我们的产品目录。" },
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
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ page?: string; q?: string }>;
}) {
  const [{ locale, slug }, query] = await Promise.all([params, searchParams]);
  const currentLocale = isLocale(locale) ? locale : "zh";
  const resolution = await resolveActiveCategoryBySlug(slug, currentLocale);

  if (!resolution) {
    const text = copy[currentLocale] ?? copy.en;

    return buildPageMetadata({
      locale: currentLocale,
      path: "/products",
      title: text.title,
      description: text.description,
      noIndex: true
    });
  }
  const category = resolution.category;

  const t = await getTranslations({ locale: currentLocale, namespace: "products" });

  return buildPageMetadata({
    locale: currentLocale,
    path: categoryLocalizedPath(category.slug),
    title: category.seoTitle || category.name,
    description: category.seoDescription || category.description || t("categoryDescriptionFallback"),
    localizedPaths: resolution.localizedPaths,
    hrefLangByLocale: { zh: "zh-CN" },
    noIndex: Boolean(query.q?.trim() || (Number(query.page) || 1) > 1)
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

  const resolution = await resolveActiveCategoryBySlug(slug, locale);

  if (!resolution) {
    notFound();
  }
  if (resolution.shouldRedirect) {
    permanentRedirect(localePathFor(categoryLocalizedPath(resolution.canonicalSlug), locale));
  }
  const category = resolution.category;
  const alternateLocalePaths = Object.fromEntries(Object.entries(resolution.localizedPaths).map(([targetLocale, path]) => [
    targetLocale,
    localePathFor(path, targetLocale as Locale)
  ])) as Partial<Record<Locale, string>>;

  return (
    <StorefrontShell locale={locale} alternateLocalePaths={alternateLocalePaths}>
      <ProductsContent
        locale={locale}
        searchParams={query}
        fixedCategorySlug={category.slug}
        categoryUrlMode="dedicated"
      />
    </StorefrontShell>
  );
}
