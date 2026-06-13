/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { getActiveCategories, getProductList } from "@/lib/catalog";
import { getCartSettings } from "@/lib/settings/cart-settings";
import { getSiteSettings } from "@/lib/settings/site-settings";

type ProductSort = "newest" | "price_asc" | "price_desc";

function readProductSort(value?: string): ProductSort | undefined {
  return value === "newest" || value === "price_asc" || value === "price_desc"
    ? value
    : undefined;
}

function buildProductsHref({
  locale,
  category,
  query,
  sort,
  page
}: {
  locale: Locale;
  category?: string;
  query?: string;
  sort?: ProductSort;
  page?: number;
}) {
  const params = new URLSearchParams();
  if (category) params.set("category", category);
  if (query) params.set("q", query);
  if (sort) params.set("sort", sort);
  if (page && page > 1) params.set("page", String(page));

  const queryString = params.toString();
  const pathname = localePathFor("/products", locale);
  return `${pathname}${queryString ? `?${queryString}` : ""}`;
}

export async function ProductsContent({
  locale = "zh",
  searchParams
}: {
  locale?: Locale;
  searchParams: { category?: string; page?: string; q?: string; sort?: string };
}) {
  const page = Math.max(1, Number(searchParams.page) || 1);
  const selectedCategory = searchParams.category?.trim() || undefined;
  const query = searchParams.q?.trim() || undefined;
  const sort = readProductSort(searchParams.sort);
  const [settings, categories, cartSettings, t] = await Promise.all([
    getSiteSettings(),
    getActiveCategories(locale),
    getCartSettings(),
    getTranslations({ locale, namespace: "products" })
  ]);
  const { products, totalPages } = await getProductList({
    categorySlug: selectedCategory,
    query,
    sort,
    locale,
    page,
    perPage: settings.productsPerPage
  });
  const productsPath = localePathFor("/products", locale);

  return (
    <section className="space-y-6 py-12">
      <div className="space-y-2">
        <p className="text-sm uppercase tracking-wide text-muted-foreground">
          {t("title")}
        </p>
        <h1 className="text-3xl font-semibold">{t("allProducts")}</h1>
        <p className="text-muted-foreground">{t("description")}</p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="space-y-4 lg:w-64">
          <form action={productsPath} className="space-y-3">
            {selectedCategory ? <input type="hidden" name="category" value={selectedCategory} /> : null}
            <label className="block space-y-1 text-sm">
              <span className="font-medium">{t("search")}</span>
              <input
                name="q"
                defaultValue={query ?? ""}
                placeholder={t("searchPlaceholder")}
                className="h-10 w-full rounded-md border bg-background px-3"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">{t("sort")}</span>
              <select
                name="sort"
                defaultValue={sort ?? ""}
                className="h-10 w-full rounded-md border bg-background px-3"
              >
                <option value="">{t("defaultSort")}</option>
                <option value="newest">{t("newest")}</option>
                <option value="price_asc">{t("priceLowToHigh")}</option>
                <option value="price_desc">{t("priceHighToLow")}</option>
              </select>
            </label>
            <Button type="submit" className="w-full" size="sm">
              {t("search")}
            </Button>
            {selectedCategory || query || sort ? (
              <Button asChild variant="outline" className="w-full" size="sm">
                <Link href={productsPath}>{t("clearFilters")}</Link>
              </Button>
            ) : null}
          </form>

          <div className="overflow-hidden rounded-md border bg-card">
            <h2 className="border-b bg-muted/40 px-3 py-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              {t("category")}
            </h2>
            <Link
              href={buildProductsHref({ locale, query, sort })}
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
                  query,
                  sort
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
                        <Link href={detailHref} className="block overflow-hidden bg-muted">
                          <img
                            src={product.imageUrl}
                            alt={product.title}
                            className="h-48 w-full object-contain transition-transform duration-200 hover:scale-[1.02]"
                          />
                        </Link>
                      ) : (
                        <Link href={detailHref} className="block h-48 w-full bg-muted" />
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
                        <div className="mt-auto flex items-center justify-between gap-3">
                          {cartSettings.enabled ? (
                            <span className="font-semibold" aria-label={t("price")}>
                              {product.price}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              {t("priceHidden")}
                            </span>
                          )}
                          {cartSettings.enabled ? (
                            <Button asChild size="sm">
                              <Link href={detailHref}>{t("viewDetails")}</Link>
                            </Button>
                          ) : null}
                        </div>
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
                      sort,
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
