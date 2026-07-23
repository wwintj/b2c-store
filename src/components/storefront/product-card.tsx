/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { AddToCartButton } from "@/components/add-to-cart-button";
import { Card, CardContent } from "@/components/ui/card";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";

export type StorefrontProductCardValue = {
  id: string;
  slug: string;
  title: string;
  categoryName: string;
  type: string;
  imageUrl: string;
  imageAlt?: string;
  price: string;
  inventoryStatus: string;
  availableStock: number;
};

export function StorefrontProductCard({ product, locale, cartEnabled, labels, priority = false, variant = "default" }: { product: StorefrontProductCardValue; locale: Locale; cartEnabled: boolean; labels: { price: string; addToCart: string; addedToCart: string; addToCartFailed: string; notEnoughStock: string; viewCart: string; outOfStock: string; lowStock: string; backorderAvailable: string }; priority?: boolean; variant?: "default" | "homepage" }) {
  const detailHref = localePathFor(`/products/${product.slug}`, locale);
  const cartHref = localePathFor("/cart", locale);
  const inventoryLabel = product.inventoryStatus === "out_of_stock" ? labels.outOfStock : product.inventoryStatus === "low_stock" ? labels.lowStock : product.inventoryStatus === "backorder" ? labels.backorderAvailable : "";
  const Title = variant === "homepage" ? "h3" : "h2";

  return <Card className={cn("flex h-full min-w-0 overflow-hidden", variant === "homepage" && "group rounded-xl border-border/70 bg-card shadow-sm transition duration-200 focus-within:border-primary/25 focus-within:ring-2 focus-within:ring-ring/40 motion-safe:hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-md")}><div className="flex min-w-0 w-full flex-col">{product.imageUrl ? <Link href={detailHref} className="block aspect-[4/3] overflow-hidden bg-muted"><img src={product.imageUrl} alt={product.imageAlt || product.title} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined} decoding="async" className={cn("h-full w-full object-cover object-center transition-transform duration-300", variant === "homepage" ? "motion-safe:group-hover:scale-[1.02]" : "hover:scale-105")} /></Link> : <Link href={detailHref} className="block aspect-[4/3] w-full bg-muted" aria-label={product.title} />}<CardContent className="flex min-w-0 flex-1 flex-col space-y-3 p-4 sm:p-5"><div className="min-w-0 flex-1 space-y-1"><p className="break-words text-xs uppercase tracking-wide text-muted-foreground">{product.categoryName || product.type.toLowerCase()}</p><Title className="min-h-14 break-words text-lg font-semibold"><Link href={detailHref} className="line-clamp-2 transition-colors hover:text-primary">{product.title}</Link></Title></div>{cartEnabled ? <div className="mt-auto flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div className="min-w-0"><span className="break-words font-semibold" aria-label={labels.price}>{product.price}</span>{inventoryLabel ? <p className={`mt-1 text-xs ${product.inventoryStatus === "out_of_stock" ? "text-red-600" : "text-amber-600"}`}>{inventoryLabel}</p> : null}</div><AddToCartButton productId={product.id} label={labels.addToCart} successLabel={labels.addedToCart} errorLabel={labels.addToCartFailed} stockErrorLabel={labels.notEnoughStock} viewCartLabel={labels.viewCart} cartHref={cartHref} disabled={product.inventoryStatus === "out_of_stock"} disabledLabel={labels.outOfStock} maxQuantity={product.availableStock} className="w-full sm:w-auto" buttonClassName="w-full sm:w-auto" /></div> : null}</CardContent></div></Card>;
}
