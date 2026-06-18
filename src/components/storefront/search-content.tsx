/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { AddToCartButton } from "@/components/add-to-cart-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { getProductList } from "@/lib/catalog";
import { getCartSettings } from "@/lib/settings/cart-settings";

function normalizeSearchQuery(value?: string) {
  return (value ?? "").trim().slice(0, 100);
}

function inventoryLabel(status: string, t: Awaited<ReturnType<typeof getTranslations>>) {
  if (status === "out_of_stock") return t("outOfStock");
  if (status === "low_stock") return t("lowStock");
  if (status === "backorder") return t("backorderAvailable");
  return "";
}

function buildSearchHref({
  locale,
  query,
  page
}: {
  locale: Locale;
  query: string;
  page?: number;
}) {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (page && page > 1) params.set("page", String(page));

  const queryString = params.toString();
  const pathname = localePathFor("/search", locale);
  return `${pathname}${queryString ? `?${queryString}` : ""}`;
}

export async function SearchContent({
  locale = "zh",
  searchParams
}: {
  locale?: Locale;
  searchParams: { q?: string; page?: string };
}) {
  const query = normalizeSearchQuery(searchParams.q);
  const page = Math.max(1, Number(searchParams.page) || 1);
  const [t, productsT, cartSettings] = await Promise.all([
    getTranslations({ locale, namespace: "search" }),
    getTranslations({ locale, namespace: "products" }),
    getCartSettings()
  ]);
  const results = query
    ? await getProductList({
        query,
        locale,
        page,
        perPage: 24
      })
    : { products: [], total: 0, totalPages: 1 };
  const cartPath = localePathFor("/cart", locale);

  return (
    <section className="space-y-6 py-12">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold">{t("title")}</h1>
        <p className="text-muted-foreground">{t("description")}</p>
      </div>

      {query ? (
        <div className="rounded-md border bg-muted/30 p-4 text-sm text-muted-foreground">
          {t("keyword")}{" "}
          <span className="font-medium text-foreground">{query}</span>
          <span className="ml-3">{t("resultCount", { count: results.total })}</span>
        </div>
      ) : (
        <div className="rounded-md border bg-muted/30 p-6 text-sm text-muted-foreground">
          {t("emptyQuery")}
        </div>
      )}

      {query && results.products.length === 0 ? (
        <div className="rounded-md border bg-muted/30 p-8 text-sm text-muted-foreground">
          {t("noResults")}
        </div>
      ) : null}

      {results.products.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {results.products.map((product) => {
            const detailHref = localePathFor(`/products/${product.slug}`, locale);
            const label = inventoryLabel(product.inventoryStatus, productsT);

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
                        <Link href={detailHref} className="line-clamp-2 transition-colors hover:text-primary">
                          {product.title}
                        </Link>
                      </h2>
                    </div>
                    {cartSettings.enabled ? (
                      <div className="mt-auto flex items-center justify-between gap-3">
                        <div>
                          <span className="font-semibold" aria-label={productsT("price")}>
                            {product.price}
                          </span>
                          {label ? (
                            <p className={`mt-1 text-xs ${product.inventoryStatus === "out_of_stock" ? "text-red-600" : "text-amber-600"}`}>
                              {label}
                            </p>
                          ) : null}
                        </div>
                        <AddToCartButton
                          productId={product.id}
                          label={productsT("addToCart")}
                          successLabel={productsT("addedToCart")}
                          errorLabel={productsT("addToCartFailed")}
                          stockErrorLabel={productsT("notEnoughStock")}
                          viewCartLabel={productsT("viewCart")}
                          cartHref={cartPath}
                          disabled={product.inventoryStatus === "out_of_stock"}
                          disabledLabel={productsT("outOfStock")}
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
      ) : null}

      {query && results.totalPages > 1 ? (
        <nav className="flex flex-wrap gap-2">
          {Array.from({ length: results.totalPages }, (_, index) => index + 1).map((item) => (
            <Button
              key={item}
              asChild
              variant={item === page ? "default" : "outline"}
              size="sm"
            >
              <Link href={buildSearchHref({ locale, query, page: item })}>{item}</Link>
            </Button>
          ))}
        </nav>
      ) : null}
    </section>
  );
}
