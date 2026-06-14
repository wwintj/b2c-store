"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { addToCart } from "@/lib/cart-actions";
import { Button } from "@/components/ui/button";

export function AddToCartButton({
  productId,
  label,
  successLabel,
  errorLabel,
  quantityLabel,
  showQuantity = false
}: {
  productId: string;
  label: string;
  successLabel: string;
  errorLabel: string;
  quantityLabel?: string;
  showQuantity?: boolean;
}) {
  const router = useRouter();
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  return (
    <div className="space-y-2">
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
            setMessage("");
            setError("");
            startTransition(async () => {
              const result = await addToCart({
                productId,
                quantity
              });

              if (!result.ok) {
                setError(errorLabel);
                return;
              }

              setMessage(successLabel);
              router.refresh();
            });
          }}
        >
          {pending ? "..." : label}
        </Button>
      </div>

      {message ? <p className="text-sm text-green-700">{message}</p> : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
