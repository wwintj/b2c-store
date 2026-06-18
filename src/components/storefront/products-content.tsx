/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { AddToCartButton } from "@/components/add-to-cart-button";
import { JsonLd } from "@/components/seo/json-ld";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
  page
}: {
  locale: Locale;
  category?: string;
  query?: string;
  page?: number;
}) {
  const params = new URLSearchParams();
  if (category) params.set("category", category);
  if (query) params.set("q", query);
  if (page && page > 1) params.set("page", String(page));

  const queryString = params.toString();
  const pathname = localePathFor("/products", locale);
  return `${pathname}${queryString ? `?${queryString}` : ""}`;
}

function inventoryLabel(status: string, t: Awaited<ReturnType<typeof getTranslations>>) {
  if (status === "out_of_stock") return t("outOfStock");
  if (status === "low_stock") return t("lowStock");
  if (status === "backorder") return t("backorderAvailable");
  return "";
}

export async function ProductsContent({
  locale = "zh",
  searchParams
}: {
  locale?: Locale;
  searchParams: { category?: string; page?: string; q?: string };
}) {
  const page = Math.max(1, Number(searchParams.page) || 1);
  const selectedCategory = searchParams.category?.trim() || undefined;
  const query = searchParams.q?.trim().slice(0, 100) || undefined;
  const [settings, categories, cartSettings, seoDefaults, t, commonT] = await Promise.all([
    getSiteSettings(),
    getActiveCategories(locale),
    getCartSettings(),
    getSeoSiteDefaults(),
    getTranslations({ locale, namespace: "products" }),
    getTranslations({ locale, namespace: "common" })
  ]);
  const { products, totalPages } = await getProductList({
    categorySlug: selectedCategory,
    query,
    locale,
    page,
    perPage: settings.productsPerPage
  });
  const productsPath = localePathFor("/products", locale);
  const cartPath = localePathFor("/cart", locale);
  const jsonLd = [
    buildBreadcrumbJsonLd({
      locale,
      siteUrl: seoDefaults.siteUrl,
      items: [
        { name: commonT("home"), path: "/" },
        { name: t("title"), path: "/products" }
      ]
    }),
    buildCollectionPageJsonLd({
      locale,
      siteUrl: seoDefaults.siteUrl,
      path: "/products",
      name: t("title"),
      description: t("description")
    })
  ];

  return (
    <section className="space-y-6 py-12">
      <JsonLd data={jsonLd} />
      <div className="grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="space-y-4 lg:w-64">
          <form action={productsPath} className="space-y-3">
            {selectedCategory ? <input type="hidden" name="category" value={selectedCategory} /> : null}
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
            <h2 className="sr-only">
              {t("category")}
            </h2>
            <Link
              href={buildProductsHref({ locale, query })}
              className={`block border-b px-3 py-3 text-sm ${!selectedCategory ? "bg-primary/10 font-medium text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
            >
              {t("allCategories")}
            </Link>
            {categories.map((category) => (
              <Link
                key={category.id}
                href={buildProductsHref({
                  locale,
                  category: category.slug,
                  query
                })}
                className={`block border-b px-3 py-3 text-sm last:border-b-0 ${selectedCategory === category.slug ? "bg-primary/10 font-medium text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
              >
                {category.name}
              </Link>
            ))}
          </div>
        </aside>

        <div className="min-w-0 space-y-6">
          {products.length === 0 ? (
            <div className="rounded-md border bg-muted/30 p-8 text-sm text-muted-foreground">
              {selectedCategory || query ? t("noResults") : t("empty")}
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {products.map((product) => {
                const detailHref = localePathFor(`/products/${product.slug}`, locale);

                return (
                  <Card key={product.id} className="flex h-full overflow-hidden">
                    <div className="flex w-full flex-col">
                      {product.imageUrl ? (
                        <Link href={detailHref} className="block aspect-[4/3] overflow-hidden bg-muted">
                          <img
                            src={product.imageUrl}
                            alt={product.title}
                            className="h-full w-full object-cover object-center transition-transform duration-300 hover:scale-105"
                          />
                        </Link>
                      ) : (
                        <Link href={detailHref} className="block aspect-[4/3] w-full bg-muted" />
                      )}
                      <CardContent className="flex flex-1 flex-col space-y-3 p-5">
                        <div className="flex-1 space-y-1">
                          <p className="text-xs uppercase tracking-wide text-muted-foreground">
                            {product.categoryName || product.type.toLowerCase()}
                          </p>
                          <h2 className="min-h-14 text-lg font-semibold">
                            <Link
                              href={detailHref}
                              className="line-clamp-2 transition-colors hover:text-primary"
                            >
                              {product.title}
                            </Link>
                          </h2>
                        </div>
                        {cartSettings.enabled ? (
                          <div className="mt-auto flex items-center justify-between gap-3">
                            <div>
                              <span className="font-semibold" aria-label={t("price")}>
                                {product.price}
                              </span>
                              {inventoryLabel(product.inventoryStatus, t) ? (
                                <p className={`mt-1 text-xs ${product.inventoryStatus === "out_of_stock" ? "text-red-600" : "text-amber-600"}`}>
                                  {inventoryLabel(product.inventoryStatus, t)}
                                </p>
                              ) : null}
                            </div>
                            <AddToCartButton
                              productId={product.id}
                              label={t("addToCart")}
                              successLabel={t("addedToCart")}
                              errorLabel={t("addToCartFailed")}
                              stockErrorLabel={t("notEnoughStock")}
                              viewCartLabel={t("viewCart")}
                              cartHref={cartPath}
                              disabled={product.inventoryStatus === "out_of_stock"}
                              disabledLabel={t("outOfStock")}
                              maxQuantity={product.availableStock}
                            />
                          </div>
                        ) : null}
                      </CardContent>
                    </div>
                  </Card>
                );
              })}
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
                      page: item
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
