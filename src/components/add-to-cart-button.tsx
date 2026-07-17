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
  secondaryAction,
  className = "",
  controlsClassName = "",
  actionRowClassName = "",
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
  secondaryAction?: ReactNode;
  className?: string;
  controlsClassName?: string;
  actionRowClassName?: string;
  buttonClassName?: string;
  inputClassName?: string;
}) {
  const router = useRouter();
  const { refreshCart } = useSiteCart();
  const { showToast } = useSiteToast();
  const [quantity, setQuantity] = useState(1);
  const [pending, startTransition] = useTransition();
  const inputSizingClassName = inputClassName || "h-10 sm:w-32";
  const maxAllowedQuantity = Math.max(1, maxQuantity);
  const setClampedQuantity = (nextQuantity: number) => {
    setQuantity(Math.max(1, Math.min(maxAllowedQuantity, nextQuantity)));
  };
  const quantityControl = showQuantity ? (
    <label className="space-y-1 text-sm">
      <span className="block text-xs uppercase tracking-wide text-muted-foreground">
        {quantityLabel}
      </span>
      <div
        className={`flex w-36 items-center overflow-hidden rounded-md border bg-background ${inputSizingClassName}`}
        dir="ltr"
      >
        <button
          type="button"
          className="flex h-full w-10 items-center justify-center border-r text-lg text-muted-foreground transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
          disabled={disabled || quantity <= 1}
          aria-label="Decrease quantity"
          onClick={() => setClampedQuantity(quantity - 1)}
        >
          -
        </button>
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          value={quantity}
          onChange={(event) => {
            const value = event.target.value.trim();

            if (!value) {
              setQuantity(1);
              return;
            }

            if (!/^\d+$/.test(value)) {
              return;
            }

            setClampedQuantity(Number(value));
          }}
          onBlur={() => setClampedQuantity(quantity)}
          disabled={disabled}
          aria-label={quantityLabel}
          className="h-full min-w-0 flex-1 border-0 bg-transparent px-2 text-center text-base outline-none"
        />
        <button
          type="button"
          className="flex h-full w-10 items-center justify-center border-l text-lg text-muted-foreground transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
          disabled={disabled || quantity >= maxAllowedQuantity}
          aria-label="Increase quantity"
          onClick={() => setClampedQuantity(quantity + 1)}
        >
          +
        </button>
      </div>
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
        {secondaryAction ? (
          <div className={actionRowClassName || "flex flex-col gap-3 sm:flex-row"}>
            {button}
            {secondaryAction}
          </div>
        ) : (
          button
        )}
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
