"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { addToCart } from "@/lib/cart-actions";
import { Button } from "@/components/ui/button";
import { useSiteCart } from "@/components/site-cart";
import { useSiteToast } from "@/components/site-toast";

export function AddToCartButton({
  productId,
  label,
  successLabel,
  errorLabel,
  viewCartLabel,
  cartHref,
  quantityLabel,
  showQuantity = false
}: {
  productId: string;
  label: string;
  successLabel: string;
  errorLabel: string;
  viewCartLabel: string;
  cartHref: string;
  quantityLabel?: string;
  showQuantity?: boolean;
}) {
  const router = useRouter();
  const { openCartDrawer, refreshCart } = useSiteCart();
  const { showToast } = useSiteToast();
  const [quantity, setQuantity] = useState(1);
  const [pending, startTransition] = useTransition();

  return (
    <div>
      <div className={showQuantity ? "flex flex-wrap items-end gap-3" : ""}>
        {showQuantity ? (
          <label className="space-y-1 text-sm">
            <span className="block text-xs uppercase tracking-wide text-muted-foreground">
              {quantityLabel}
            </span>
            <input
              type="number"
              min={1}
              max={99}
              value={quantity}
              onChange={(event) => {
                const nextQuantity = Number(event.target.value);
                setQuantity(Number.isFinite(nextQuantity) ? nextQuantity : 1);
              }}
              className="h-10 w-24 rounded-md border bg-background px-3"
            />
          </label>
        ) : null}

        <Button
          type="button"
          size={showQuantity ? "default" : "sm"}
          disabled={pending}
          onClick={() => {
            startTransition(async () => {
              const result = await addToCart({
                productId,
                quantity
              });

              if (!result.ok) {
                showToast({
                  type: "error",
                  title: errorLabel
                });
                return;
              }

              showToast({
                type: "success",
                title: successLabel,
                action: {
                  label: viewCartLabel,
                  href: cartHref
                }
              });
              await refreshCart();
              openCartDrawer();
              router.refresh();
            });
          }}
        >
          {pending ? "..." : label}
        </Button>
      </div>
    </div>
  );
}
