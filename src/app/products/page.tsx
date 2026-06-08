/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getActiveProducts } from "@/lib/catalog";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function ProductsPage() {
  const products = await getActiveProducts(50);

  return (
    <StorefrontShell>
      <section className="space-y-6 py-10">
        <div>
          <h1 className="text-3xl font-semibold">Products</h1>
          <p className="mt-2 text-muted-foreground">
            Browse available products, digital goods, and services.
          </p>
        </div>
        {products.length === 0 ? (
          <div className="rounded-md border bg-muted/30 p-8 text-sm text-muted-foreground">
            No products yet.
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => (
              <Card key={product.id} className="overflow-hidden">
                {product.imageUrl ? (
                  <img
                    src={product.imageUrl}
                    alt={product.title}
                    className="aspect-[4/3] w-full object-cover"
                  />
                ) : (
                  <div className="aspect-[4/3] w-full bg-muted" />
                )}
                <CardContent className="space-y-3 p-5">
                  <div className="space-y-1">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">
                      {product.categoryName || product.type.toLowerCase()}
                    </p>
                    <h2 className="text-lg font-semibold">{product.title}</h2>
                    <p className="line-clamp-2 min-h-10 text-sm text-muted-foreground">
                      {product.shortDescription || "Product details are coming soon."}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-semibold">{product.price}</span>
                    <Button asChild size="sm">
                      <Link href={`/products/${product.slug}`}>View Details</Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </StorefrontShell>
  );
}
