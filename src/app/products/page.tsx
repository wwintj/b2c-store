/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getActiveCategories, getProductList } from "@/lib/catalog";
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
  const [settings, categories] = await Promise.all([
    getSiteSettings(),
    getActiveCategories()
  ]);
  const { products, totalPages } = await getProductList({
    categorySlug: selectedCategory,
    query,
    page,
    perPage: settings.productsPerPage
  });

  return (
    <StorefrontShell>
      <section className="space-y-6 py-10">
        <div>
          <h1 className="text-3xl font-semibold">Products</h1>
          <p className="mt-2 text-muted-foreground">
            Browse available products, digital goods, and services.
          </p>
        </div>
        <div className="grid gap-8 lg:grid-cols-[240px_minmax(0,1fr)]">
          <aside className="space-y-4">
            <div className="rounded-md border bg-muted/30 p-3">
              <div className="text-sm text-muted-foreground">
                <Link href="/" className="hover:text-foreground">Home</Link>
                <span className="px-2">/</span>
                <Link href="/products" className="font-medium text-foreground hover:text-primary">
                  Products
                </Link>
              </div>
              <h2 className="mt-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Categories
              </h2>
            </div>
            <form action="/products" className="space-y-2 rounded-md border bg-card p-3">
              {selectedCategory ? <input type="hidden" name="category" value={selectedCategory} /> : null}
              <label className="space-y-1 text-sm">
                <span className="font-medium">Search</span>
                <input
                  name="q"
                  defaultValue={query ?? ""}
                  placeholder="Search products..."
                  className="h-10 w-full rounded-md border bg-background px-3"
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" size="sm">Search</Button>
                <Button asChild variant="outline" size="sm">
                  <Link href="/products">Clear</Link>
                </Button>
              </div>
            </form>
            {categories.map((category) => (
              <Link
                key={category.id}
                href={`/products?category=${encodeURIComponent(category.slug)}${query ? `&q=${encodeURIComponent(query)}` : ""}`}
                className={`block rounded-md border px-3 py-3 text-sm shadow-sm transition-colors ${selectedCategory === category.slug ? "border-primary bg-primary/10 font-medium text-foreground" : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground"}`}
              >
                {category.name}
              </Link>
            ))}
          </aside>
          <div className="space-y-6">
            {products.length === 0 ? (
              <div className="rounded-md border bg-muted/30 p-8 text-sm text-muted-foreground">
                No products yet.
              </div>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {products.map((product) => (
                  <Card key={product.id} className="flex h-full overflow-hidden">
                    <div className="flex w-full flex-col">
                    {product.imageUrl ? (
                      <img
                        src={product.imageUrl}
                        alt={product.title}
                        className="h-48 w-full bg-muted object-contain"
                      />
                    ) : (
                      <div className="h-48 w-full bg-muted" />
                    )}
                    <CardContent className="flex flex-1 flex-col space-y-3 p-5">
                      <div className="flex-1 space-y-1">
                        <p className="text-xs uppercase tracking-wide text-muted-foreground">
                          {product.categoryName || product.type.toLowerCase()}
                        </p>
                        <h2 className="line-clamp-2 min-h-14 text-lg font-semibold">{product.title}</h2>
                        <p className="line-clamp-3 min-h-16 text-sm text-muted-foreground">
                          {product.shortDescription || "Product details are coming soon."}
                        </p>
                      </div>
                      <div className="mt-auto flex items-center justify-between gap-3">
                        <span className="font-semibold">{product.price}</span>
                        <Button asChild size="sm">
                          <Link href={`/products/${product.slug}`}>View Details</Link>
                        </Button>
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
