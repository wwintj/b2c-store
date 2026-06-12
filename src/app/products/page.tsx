/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getActiveCategories, getProductList } from "@/lib/catalog";
import { getCartSettings } from "@/lib/settings/cart-settings";
import { getSiteSettings } from "@/lib/settings/site-settings";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function buildPageHref(category: string | undefined, query: string | undefined, page: number) {
  const params = new URLSearchParams();
  if (category) {
    params.set("category", category);
  }
  if (query) {
    params.set("q", query);
  }
  if (page > 1) {
    params.set("page", String(page));
  }

  const queryString = params.toString();
  return `/products${queryString ? `?${queryString}` : ""}`;
}

export default async function ProductsPage({
  searchParams
}: {
  searchParams: Promise<{ category?: string; page?: string; q?: string }>;
}) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const selectedCategory = params.category?.trim() || undefined;
  const query = params.q?.trim() || undefined;
  const [settings, categories, cartSettings] = await Promise.all([
    getSiteSettings(),
    getActiveCategories(),
    getCartSettings()
  ]);
  const t = await getTranslations({ locale: "zh", namespace: "products" });
  const { products, totalPages } = await getProductList({
    categorySlug: selectedCategory,
    query,
    page,
    perPage: settings.productsPerPage
  });

  return (
    <StorefrontShell locale="zh">
      <section className="space-y-6 py-12">
        <div className="grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
          <aside className="space-y-4 lg:w-64">
            <form action="/products">
              {selectedCategory ? <input type="hidden" name="category" value={selectedCategory} /> : null}
              <label className="text-sm">
                <input
                  name="q"
                  defaultValue={query ?? ""}
                  placeholder={t("searchPlaceholder")}
                  className="h-10 w-full rounded-md border bg-background px-3"
                />
              </label>
            </form>
            <div className="overflow-hidden rounded-md border bg-card">
              <h2 className="border-b bg-muted/40 px-3 py-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                {t("category")}
              </h2>
              {categories.map((category) => (
                <Link
                  key={category.id}
                  href={`/products?category=${encodeURIComponent(category.slug)}${query ? `&q=${encodeURIComponent(query)}` : ""}`}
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
                {t("empty")}
              </div>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {products.map((product) => (
                  <Card key={product.id} className="flex h-full overflow-hidden">
                    <div className="flex w-full flex-col">
                      {product.imageUrl ? (
                        <Link href={`/products/${product.slug}`} className="block overflow-hidden bg-muted">
                          <img
                            src={product.imageUrl}
                            alt={product.title}
                            className="h-48 w-full object-contain transition-transform duration-200 hover:scale-[1.02]"
                          />
                        </Link>
                      ) : (
                        <Link href={`/products/${product.slug}`} className="block h-48 w-full bg-muted" />
                      )}
                      <CardContent className="flex flex-1 flex-col space-y-3 p-5">
                        <div className="flex-1 space-y-1">
                          <p className="text-xs uppercase tracking-wide text-muted-foreground">
                            {product.categoryName || product.type.toLowerCase()}
                          </p>
                          <h2 className="min-h-14 text-lg font-semibold">
                            <Link
                              href={`/products/${product.slug}`}
                              className="line-clamp-2 transition-colors hover:text-primary"
                            >
                              {product.title}
                            </Link>
                          </h2>
                        </div>
                        <div className="mt-auto flex items-center justify-between gap-3">
                          {cartSettings.enabled ? (
                            <span className="font-semibold">{product.price}</span>
                          ) : (
                            <span />
                          )}
                          {cartSettings.enabled ? (
                            <Button asChild size="sm">
                              <Link href={`/products/${product.slug}`}>{t("details")}</Link>
                            </Button>
                          ) : null}
                        </div>
                      </CardContent>
                    </div>
                  </Card>
                ))}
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
                    <Link href={buildPageHref(selectedCategory, query, item)}>{item}</Link>
                  </Button>
                ))}
              </nav>
            ) : null}
          </div>
        </div>
      </section>
    </StorefrontShell>
  );
}
