import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductImageGallery } from "@/components/product-image-gallery";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { getActiveProductBySlug } from "@/lib/catalog";
import { sanitizeHtml } from "@/lib/html-sanitize";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const htmlContentClassName =
  "product-html-content prose prose-sm max-w-none overflow-x-auto text-muted-foreground [&_figcaption]:mt-2 [&_figcaption]:text-center [&_figcaption]:text-xs [&_figure]:my-4 [&_img]:mx-auto [&_img]:h-auto [&_img]:max-w-full [&_table]:my-4 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:px-3 [&_td]:py-2 [&_th]:border [&_th]:px-3 [&_th]:py-2";

export default async function ProductDetailPage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getActiveProductBySlug(slug);

  if (!product) {
    notFound();
  }

  return (
    <StorefrontShell>
      <article className="space-y-10 py-10">
        <section className="grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(360px,0.9fr)]">
          <ProductImageGallery images={product.images} title={product.title} />

          <div className="space-y-6">
            <nav className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <Link href="/" className="hover:text-foreground">Home</Link>
              <span>/</span>
              {product.categorySlug ? (
                <Link
                  href={`/products?category=${encodeURIComponent(product.categorySlug)}`}
                  className="hover:text-foreground"
                >
                  {product.categoryName || "Products"}
                </Link>
              ) : (
                <Link href="/products" className="hover:text-foreground">Products</Link>
              )}
              <span>/</span>
              <span className="text-foreground">{product.title}</span>
            </nav>

            <div>
              <p className="text-sm uppercase tracking-wide text-muted-foreground">
                {product.categoryName || product.type.toLowerCase()}
              </p>
              <h1 className="mt-2 text-3xl font-semibold">{product.title}</h1>
            </div>

            {product.shortDescription ? (
              <div
                className={htmlContentClassName}
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(product.shortDescription) }}
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                Product overview content is coming soon.
              </p>
            )}

            <aside className="space-y-4 rounded-md border bg-card p-5">
              <div>
                <p className="text-sm text-muted-foreground">Price</p>
                <p className="mt-1 text-2xl font-semibold">{product.price}</p>
                <p className="text-xs text-muted-foreground">{product.currency}</p>
              </div>
              <div className="rounded-md bg-muted/40 p-3 text-sm text-muted-foreground">
                Status: available for preview
              </div>
              <Button disabled className="w-full">Add to Cart</Button>
              <p className="text-xs text-muted-foreground">
                Cart is not available yet.
              </p>
            </aside>
          </div>
        </section>

        <section className="space-y-4 border-t pt-8">
          <h2 className="text-2xl font-semibold">Product Details</h2>
          {product.description ? (
            <div
              className={htmlContentClassName}
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(product.description) }}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              Product detail content is coming soon.
            </p>
          )}
        </section>

        {product.media.length ? (
          <section className="space-y-2 rounded-md border bg-muted/30 p-4">
            <h2 className="text-sm font-semibold">Media</h2>
            {product.media.map((item) => (
              <a
                key={item.id}
                href={item.url}
                className="block break-all text-sm text-primary hover:underline"
              >
                {item.kind === "video" ? "Video" : "Attachment"}: {item.fileName}
              </a>
            ))}
          </section>
        ) : null}
      </article>
    </StorefrontShell>
  );
}
