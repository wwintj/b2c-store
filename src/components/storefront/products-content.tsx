import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { JsonLd } from "@/components/seo/json-ld";
import { StorefrontProductCard } from "@/components/storefront/product-card";
import { Button } from "@/components/ui/button";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { getActiveCategories, getProductList } from "@/lib/catalog";
import { buildBreadcrumbJsonLd, buildCollectionPageJsonLd } from "@/lib/seo/json-ld";
import { getSeoSiteDefaults } from "@/lib/seo/metadata";
import { getCartSettings } from "@/lib/settings/cart-settings";
import { getSiteSettings } from "@/lib/settings/site-settings";

function buildProductsHref({
  locale,
  category,
  query,
  page,
  mode = "query"
}: {
  locale: Locale;
  category?: string;
  query?: string;
  page?: number;
  mode?: "query" | "dedicated";
}) {
  const params = new URLSearchParams();
  if (category && mode === "query") params.set("category", category);
  if (query) params.set("q", query);
  if (page && page > 1) params.set("page", String(page));

  const queryString = params.toString();
  const pathname = localePathFor(
    category && mode === "dedicated"
      ? `/products/category/${encodeURIComponent(category)}`
      : "/products",
    locale
  );
  return `${pathname}${queryString ? `?${queryString}` : ""}`;
}

export async function ProductsContent({
  locale = "zh",
  searchParams,
  fixedCategorySlug,
  categoryUrlMode = "query"
}: {
  locale?: Locale;
  searchParams: { category?: string; page?: string; q?: string };
  fixedCategorySlug?: string;
  categoryUrlMode?: "query" | "dedicated";
}) {
  const page = Math.max(1, Number(searchParams.page) || 1);
  const selectedCategory = fixedCategorySlug?.trim() || searchParams.category?.trim() || undefined;
  const isDedicatedCategoryPage = Boolean(fixedCategorySlug);
  const query = searchParams.q?.trim().slice(0, 100) || undefined;
  const [settings, categories, cartSettings, seoDefaults, t, commonT] = await Promise.all([
    getSiteSettings(),
    getActiveCategories(locale),
    getCartSettings(),
    getSeoSiteDefaults(),
    getTranslations({ locale, namespace: "products" }),
    getTranslations({ locale, namespace: "common" })
  ]);
  const { products, total, totalPages, categoryFound, category } = await getProductList({
    categorySlug: selectedCategory,
    query,
    locale,
    page,
    perPage: settings.productsPerPage
  });
  const productsPath = localePathFor("/products", locale);
  const categoryJsonLdPath = category
    ? categoryUrlMode === "dedicated"
      ? `/products/category/${encodeURIComponent(category.slug)}`
      : `/products?category=${encodeURIComponent(category.slug)}`
    : "/products";
  const searchFormAction = isDedicatedCategoryPage && selectedCategory
    ? buildProductsHref({ locale, category: selectedCategory, mode: "dedicated" })
    : productsPath;
  const categoryDescription = category ? category.description || t("categoryDescriptionFallback") : "";
  const productCardLabels = { price: t("price"), addToCart: t("addToCart"), addedToCart: t("addedToCart"), addToCartFailed: t("addToCartFailed"), notEnoughStock: t("notEnoughStock"), viewCart: t("viewCart"), outOfStock: t("outOfStock"), lowStock: t("lowStock"), backorderAvailable: t("backorderAvailable") };
  const breadcrumbItems = [
    { name: commonT("home"), path: "/" },
    { name: t("title"), path: "/products" },
    ...(category ? [{ name: category.name, path: categoryJsonLdPath }] : [])
  ];
  const jsonLd = [
    buildBreadcrumbJsonLd({
      locale,
      siteUrl: seoDefaults.siteUrl,
      items: breadcrumbItems
    }),
    buildCollectionPageJsonLd({
      locale,
      siteUrl: seoDefaults.siteUrl,
      path: categoryJsonLdPath,
      name: category?.name ?? t("title"),
      description: categoryDescription || t("description")
    })
  ];

  return (
    <section className="space-y-6 py-12">
      <JsonLd data={jsonLd} />
      <div className="grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="space-y-4 lg:w-64">
          <form action={searchFormAction} className="space-y-3">
            {selectedCategory && !isDedicatedCategoryPage ? <input type="hidden" name="category" value={selectedCategory} /> : null}
            <label className="block space-y-1 text-sm">
              <span className="sr-only">{t("search")}</span>
              <input
                name="q"
                defaultValue={query ?? ""}
                placeholder={t("searchPlaceholder")}
                className="h-10 w-full rounded-md border bg-background px-3"
              />
            </label>
            <Button type="submit" className="sr-only">
              {t("search")}
            </Button>
            {selectedCategory || query ? (
              <Button asChild variant="outline" className="w-full" size="sm">
                <Link href={productsPath}>{t("clearFilters")}</Link>
              </Button>
            ) : null}
          </form>

          <div className="overflow-hidden rounded-md border bg-card">
            <h2 className="border-b bg-muted/40 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t("categoriesTitle")}
            </h2>
            <Link
              href={buildProductsHref({ locale, query })}
              className={`block border-b px-3 py-3 text-sm ${!selectedCategory ? "bg-primary/10 font-medium text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
            >
              {t("allCategories")}
            </Link>
            {categories.length ? (
              categories.map((category) => (
                <Link
                  key={category.id}
                  href={buildProductsHref({
                    locale,
                    category: category.slug,
                    query,
                    mode: "dedicated"
                  })}
                  className={`block border-b px-3 py-3 text-sm last:border-b-0 ${selectedCategory === category.slug ? "bg-primary/10 font-medium text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
                >
                  {category.name}
                </Link>
              ))
            ) : (
              <p className="px-3 py-3 text-sm text-muted-foreground">{t("noCategories")}</p>
            )}
          </div>
        </aside>

        <div className="min-w-0 space-y-6">
          {category ? (
            <div className="rounded-xl border bg-card p-6 shadow-sm">
              <p className="text-sm font-medium text-muted-foreground">{t("category")}</p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight">{category.name}</h1>
              <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground">
                {categoryDescription}
              </p>
              <p className="mt-4 text-sm font-medium text-foreground">
                {t("categoryProductCount", { count: total })}
              </p>
            </div>
          ) : null}

          {products.length === 0 ? (
            <div className="rounded-md border bg-muted/30 p-8 text-sm text-muted-foreground">
              {selectedCategory && !categoryFound ? (
                <div className="space-y-3">
                  <h2 className="text-lg font-semibold text-foreground">{t("categoryNotFoundTitle")}</h2>
                  <p>{t("categoryNotFoundDescription")}</p>
                  <Button asChild variant="outline" size="sm">
                    <Link href={productsPath}>{t("viewAllProducts")}</Link>
                  </Button>
                </div>
              ) : category ? (
                <div className="space-y-3">
                  <p>{query ? t("noResults") : t("selectedCategoryEmpty")}</p>
                  <Button asChild variant="outline" size="sm">
                    <Link href={productsPath}>{t("viewAllProducts")}</Link>
                  </Button>
                </div>
              ) : (
                selectedCategory || query ? t("noResults") : t("empty")
              )}
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {products.map((product, index) => <StorefrontProductCard key={product.id} product={product} locale={locale} cartEnabled={cartSettings.enabled} labels={productCardLabels} priority={index === 0} />)}
            </div>
          )}

          {totalPages > 1 ? (
            <nav className="flex flex-wrap gap-2">
              {Array.from({ length: totalPages }, (_, index) => index + 1).map((item) => (
                <Button
                  key={item}
                  asChild
                  variant={item === page ? "default" : "outline"}
                  size="sm"
                >
                  <Link
                    href={buildProductsHref({
                      locale,
                      category: selectedCategory,
                      query,
                      page: item,
                      mode: categoryUrlMode
                    })}
                  >
                    {item}
                  </Link>
                </Button>
              ))}
            </nav>
          ) : null}
        </div>
      </div>
    </section>
  );
}
