"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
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
  stockErrorLabel,
  viewCartLabel,
  cartHref,
  quantityLabel,
  showQuantity = false,
  disabled = false,
  disabledLabel,
  maxQuantity = 99,
  leadingContent,
  className = "",
  controlsClassName = "",
  buttonClassName = "",
  inputClassName = ""
}: {
  productId: string;
  label: string;
  successLabel: string;
  errorLabel: string;
  stockErrorLabel?: string;
  viewCartLabel: string;
  cartHref: string;
  quantityLabel?: string;
  showQuantity?: boolean;
  disabled?: boolean;
  disabledLabel?: string;
  maxQuantity?: number;
  leadingContent?: ReactNode;
  className?: string;
  controlsClassName?: string;
  buttonClassName?: string;
  inputClassName?: string;
}) {
  const router = useRouter();
  const { refreshCart } = useSiteCart();
  const { showToast } = useSiteToast();
  const [quantity, setQuantity] = useState(1);
  const [pending, startTransition] = useTransition();
  const inputSizingClassName = inputClassName || "h-10 sm:w-32";
  const quantityControl = showQuantity ? (
    <label className="space-y-1 text-sm">
      <span className="block text-xs uppercase tracking-wide text-muted-foreground">
        {quantityLabel}
      </span>
      <input
        type="number"
        min={1}
        max={maxQuantity}
        value={quantity}
        onChange={(event) => {
          const nextQuantity = Number(event.target.value);
          const normalized = Number.isFinite(nextQuantity) ? nextQuantity : 1;
          setQuantity(Math.max(1, Math.min(maxQuantity, normalized)));
        }}
        disabled={disabled}
        className={`w-full rounded-md border bg-background px-3 ${inputSizingClassName}`}
      />
    </label>
  ) : null;

  const button = (
    <Button
      type="button"
      size={showQuantity ? "default" : "sm"}
      className={buttonClassName}
      disabled={pending || disabled}
      onClick={() => {
        startTransition(async () => {
          const result = await addToCart({
            productId,
            quantity
          });

          if (!result.ok) {
            showToast({
              type: "error",
              title: result.message === "not_enough_stock" && stockErrorLabel ? stockErrorLabel : errorLabel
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
          router.refresh();
        });
      }}
    >
      {pending ? "..." : disabled && disabledLabel ? disabledLabel : label}
    </Button>
  );

  if (showQuantity && leadingContent) {
    return (
      <div className={className}>
        <div className={controlsClassName}>
          {leadingContent}
          {quantityControl}
        </div>
        {button}
      </div>
    );
  }

  return (
    <div className={className}>
      <div
        className={
          showQuantity
            ? `flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-end ${controlsClassName}`
            : controlsClassName
        }
      >
        {quantityControl}
        {button}
      </div>
    </div>
  );
}
