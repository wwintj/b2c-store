/* eslint-disable @next/next/no-img-element */
import { notFound } from "next/navigation";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { getActiveProductBySlug } from "@/lib/catalog";
import { sanitizeHtml } from "@/lib/html-sanitize";

export const dynamic = "force-dynamic";
export const revalidate = 0;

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
      <section className="grid gap-8 py-10 md:grid-cols-2">
        <div className="space-y-3">
          {product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.title}
              className="aspect-square w-full rounded-md border bg-muted object-contain"
            />
          ) : (
            <div className="aspect-square rounded-md border bg-muted" />
          )}
          {product.images.length > 1 ? (
            <div className="grid grid-cols-4 gap-2">
              {product.images.map((image) => (
                <img
                  key={image.id}
                  src={image.url}
                  alt={image.alt ?? product.title}
                  className="aspect-square rounded-md border bg-muted object-contain"
                />
              ))}
            </div>
          ) : null}
        </div>
        <div className="space-y-5">
          <div>
            <p className="text-sm uppercase tracking-wide text-muted-foreground">
              {product.categoryName || product.type.toLowerCase()}
            </p>
            <h1 className="mt-2 text-3xl font-semibold">{product.title}</h1>
          </div>
          <p className="text-2xl font-semibold">{product.price}</p>
          {product.shortDescription ? (
            <div
              className="product-html-content prose prose-sm max-w-none overflow-x-auto text-muted-foreground [&_figcaption]:mt-2 [&_figcaption]:text-center [&_figcaption]:text-xs [&_figure]:my-4 [&_img]:mx-auto [&_img]:h-auto [&_img]:max-w-full [&_table]:my-4 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:px-3 [&_td]:py-2 [&_th]:border [&_th]:px-3 [&_th]:py-2"
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(product.shortDescription) }}
            />
          ) : null}
          {product.description ? (
            <div
              className="product-html-content prose prose-sm max-w-none overflow-x-auto text-muted-foreground [&_figcaption]:mt-2 [&_figcaption]:text-center [&_figcaption]:text-xs [&_figure]:my-4 [&_img]:mx-auto [&_img]:h-auto [&_img]:max-w-full [&_table]:my-4 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:px-3 [&_td]:py-2 [&_th]:border [&_th]:px-3 [&_th]:py-2"
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(product.description) }}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              Product detail content is coming soon.
            </p>
          )}
          <Button disabled>Add to Cart</Button>
          {product.media.length ? (
            <div className="space-y-2 rounded-md border bg-muted/30 p-4">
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
            </div>
          ) : null}
        </div>
      </section>
    </StorefrontShell>
  );
}
