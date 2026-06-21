"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Minus, Plus, ShoppingCart, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSiteToast } from "@/components/site-toast";
import {
  clearCartItems,
  getCartSnapshot,
  removeCartItemById,
  setCartItemQuantity
} from "@/lib/cart-actions";
import type { Locale } from "@/i18n/routing";

type CartDrawerItem = {
  id: string;
  slug: string;
  title: string;
  imageUrl: string;
  quantity: number;
  unitPrice: string;
  subtotal: string;
};

type CartSnapshot = {
  items: CartDrawerItem[];
  itemCount: number;
  formattedTotal: string;
};

type CartLabels = {
  title: string;
  emptyTitle: string;
  emptyDescription: string;
  viewCart: string;
  checkout: string;
  continueShopping: string;
  quantity: string;
  unitPrice: string;
  subtotal: string;
  total: string;
  remove: string;
  clear: string;
  itemRemoved: string;
  quantityUpdated: string;
  cartCleared: string;
  failedUpdate: string;
  failedRemove: string;
  notEnoughStock: string;
  close: string;
};

type CartPaths = {
  cart: string;
  checkout: string;
  products: string;
};

type SiteCartContextValue = {
  itemCount: number;
  refreshCart: () => Promise<CartSnapshot>;
  openCartDrawer: (trigger?: HTMLElement) => void;
  closeCartDrawer: () => void;
};

const emptySnapshot: CartSnapshot = {
  items: [],
  itemCount: 0,
  formattedTotal: ""
};

const SiteCartContext = createContext<SiteCartContextValue | null>(null);

export function SiteCartProvider({
  children,
  enabled,
  initialCount,
  locale,
  labels,
  paths
}: {
  children: React.ReactNode;
  enabled: boolean;
  initialCount: number;
  locale: Locale;
  labels: CartLabels;
  paths: CartPaths;
}) {
  const router = useRouter();
  const { showToast } = useSiteToast();
  const [open, setOpen] = useState(false);
  const [snapshot, setSnapshot] = useState<CartSnapshot>({
    ...emptySnapshot,
    itemCount: initialCount
  });
  const [pendingItemId, setPendingItemId] = useState("");
  const [pending, startTransition] = useTransition();
  const drawerTriggerRef = useRef<HTMLElement | null>(null);

  const refreshCart = useCallback(async () => {
    if (!enabled) {
      setSnapshot(emptySnapshot);
      return emptySnapshot;
    }

    const nextSnapshot = await getCartSnapshot(locale);
    setSnapshot(nextSnapshot);
    return nextSnapshot;
  }, [enabled, locale]);

  const openCartDrawer = useCallback((trigger?: HTMLElement) => {
    if (!enabled) {
      return;
    }

    drawerTriggerRef.current = trigger ?? (document.activeElement as HTMLElement | null);
    setOpen(true);
    void refreshCart();
  }, [enabled, refreshCart]);

  const closeCartDrawer = useCallback(() => {
    setOpen(false);
    window.requestAnimationFrame(() => drawerTriggerRef.current?.focus());
  }, []);

  async function updateQuantity(itemId: string, quantity: number) {
    setPendingItemId(itemId);
    try {
      const result = await setCartItemQuantity({ itemId, quantity });
      if (!result.ok) {
        showToast({ type: "error", title: result.message === "not_enough_stock" ? labels.notEnoughStock : labels.failedUpdate });
        return;
      }
      await refreshCart();
      router.refresh();
      showToast({ type: "success", title: labels.quantityUpdated });
    } catch {
      showToast({ type: "error", title: labels.failedUpdate });
    } finally {
      setPendingItemId("");
    }
  }

  async function removeItem(itemId: string) {
    setPendingItemId(itemId);
    try {
      await removeCartItemById(itemId);
      await refreshCart();
      router.refresh();
      showToast({ type: "success", title: labels.itemRemoved });
    } catch {
      showToast({ type: "error", title: labels.failedRemove });
    } finally {
      setPendingItemId("");
    }
  }

  function clearCart() {
    startTransition(async () => {
      try {
        await clearCartItems();
        await refreshCart();
        router.refresh();
        showToast({ type: "success", title: labels.cartCleared });
      } catch {
        showToast({ type: "error", title: labels.failedUpdate });
      }
    });
  }

  useEffect(() => {
    setSnapshot((current) => ({
      ...current,
      itemCount: initialCount
    }));
  }, [initialCount]);

  const value = useMemo(
    () => ({
      itemCount: snapshot.itemCount,
      refreshCart,
      openCartDrawer,
      closeCartDrawer
    }),
    [snapshot.itemCount, refreshCart, openCartDrawer, closeCartDrawer]
  );

  return (
    <SiteCartContext.Provider value={value}>
      {children}
      {enabled && open ? (
        <CartDrawer
          snapshot={snapshot}
          labels={labels}
          paths={paths}
          pending={pending}
          pendingItemId={pendingItemId}
          onClose={closeCartDrawer}
          onUpdateQuantity={updateQuantity}
          onRemoveItem={removeItem}
          onClearCart={clearCart}
        />
      ) : null}
    </SiteCartContext.Provider>
  );
}

export function useSiteCart() {
  const context = useContext(SiteCartContext);

  if (!context) {
    throw new Error("useSiteCart must be used within SiteCartProvider");
  }

  return context;
}

export function CartHeaderButton({ label }: { label: string }) {
  const { itemCount, openCartDrawer } = useSiteCart();

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="relative gap-2 px-3"
      aria-label={label}
      onClick={(event) => openCartDrawer(event.currentTarget)}
    >
      <ShoppingCart className="h-4 w-4" />
      <span className="hidden sm:inline">{label}</span>
      <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] leading-none text-primary-foreground">
        {itemCount}
      </span>
    </Button>
  );
}

export function CartQuantityControls({
  itemId,
  quantity,
  labels,
  compact = false,
  showRemove = true,
  showQuantity = true
}: {
  itemId: string;
  quantity: number;
  labels: Pick<CartLabels, "quantity" | "remove" | "itemRemoved" | "quantityUpdated" | "failedUpdate" | "failedRemove" | "notEnoughStock">;
  compact?: boolean;
  showRemove?: boolean;
  showQuantity?: boolean;
}) {
  const router = useRouter();
  const { showToast } = useSiteToast();
  const { refreshCart } = useSiteCart();
  const [pending, startTransition] = useTransition();

  function updateQuantity(nextQuantity: number) {
    startTransition(async () => {
      try {
        const result = await setCartItemQuantity({
          itemId,
          quantity: nextQuantity
        });
        if (!result.ok) {
          showToast({ type: "error", title: result.message === "not_enough_stock" ? labels.notEnoughStock : labels.failedUpdate });
          return;
        }
        await refreshCart();
        router.refresh();
        showToast({ type: "success", title: labels.quantityUpdated });
      } catch {
        showToast({ type: "error", title: labels.failedUpdate });
      }
    });
  }

  function removeItem() {
    startTransition(async () => {
      try {
        await removeCartItemById(itemId);
        await refreshCart();
        router.refresh();
        showToast({ type: "success", title: labels.itemRemoved });
      } catch {
        showToast({ type: "error", title: labels.failedRemove });
      }
    });
  }

  return (
    <div className={`flex flex-wrap items-center gap-2 ${compact ? "" : "min-w-44"}`}>
      {showQuantity ? (
        <div className="inline-flex items-center rounded-md border bg-background">
          <button
            type="button"
            className="p-2 disabled:opacity-40"
            aria-label={`${labels.quantity} -`}
            disabled={pending || quantity <= 1}
            onClick={() => updateQuantity(quantity - 1)}
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span className="min-w-8 text-center text-sm">{quantity}</span>
          <button
            type="button"
            className="p-2 disabled:opacity-40"
            aria-label={`${labels.quantity} +`}
            disabled={pending || quantity >= 99}
            onClick={() => updateQuantity(quantity + 1)}
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}
      {showRemove ? (
        <Button type="button" variant="outline" size="sm" disabled={pending} onClick={removeItem}>
          {compact ? <Trash2 className="h-3.5 w-3.5" /> : labels.remove}
        </Button>
      ) : null}
    </div>
  );
}

function CartDrawer({
  snapshot,
  labels,
  paths,
  pending,
  pendingItemId,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart
}: {
  snapshot: CartSnapshot;
  labels: CartLabels;
  paths: CartPaths;
  pending: boolean;
  pendingItemId: string;
  onClose: () => void;
  onUpdateQuantity: (itemId: string, quantity: number) => void;
  onRemoveItem: (itemId: string) => void;
  onClearCart: () => void;
}) {
  const drawerRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = Array.from(drawerRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      ) ?? []).filter((element) => element.getClientRects().length > 0);
      if (!focusable.length) {
        event.preventDefault();
        drawerRef.current?.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[90]">
      <div
        className="absolute inset-0 bg-black/40"
        role="presentation"
        onClick={onClose}
      />
      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-drawer-title"
        tabIndex={-1}
        className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-background shadow-2xl"
      >
        <div className="flex items-center justify-between border-b p-5">
          <div>
            <h2 id="cart-drawer-title" className="text-lg font-semibold">{labels.title}</h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            className="rounded-md p-2 hover:bg-muted"
            aria-label={labels.close}
            onClick={onClose}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {snapshot.items.length ? (
          <>
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {snapshot.items.map((item) => (
                <div key={item.id} className="grid grid-cols-[72px_minmax(0,1fr)] gap-3 rounded-lg border p-3">
                  <Link href={`${paths.products}/${item.slug}`} onClick={onClose}>
                    {item.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="h-16 w-16 rounded-md object-contain"
                      />
                    ) : (
                      <span className="block h-16 w-16 rounded-md bg-muted" />
                    )}
                  </Link>
                  <div className="min-w-0 space-y-2">
                    <Link
                      href={`${paths.products}/${item.slug}`}
                      onClick={onClose}
                      className="line-clamp-2 text-sm font-medium hover:text-primary"
                    >
                      {item.title}
                    </Link>
                    <div className="flex justify-between gap-2 text-xs text-muted-foreground">
                      <span>{labels.unitPrice}: {item.unitPrice}</span>
                      <span>{labels.subtotal}: {item.subtotal}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center rounded-md border bg-background">
                        <button
                          type="button"
                          className="p-2 disabled:opacity-40"
                          aria-label={`${labels.quantity} -`}
                          disabled={pendingItemId === item.id || item.quantity <= 1}
                          onClick={() => onUpdateQuantity(item.id, item.quantity - 1)}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-8 text-center text-sm">{item.quantity}</span>
                        <button
                          type="button"
                          className="p-2 disabled:opacity-40"
                          aria-label={`${labels.quantity} +`}
                          disabled={pendingItemId === item.id || item.quantity >= 99}
                          onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={pendingItemId === item.id}
                        aria-label={`${labels.remove}: ${item.title}`}
                        onClick={() => onRemoveItem(item.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-3 border-t p-5">
              <div className="flex items-center justify-between text-base font-semibold">
                <span>{labels.total}</span>
                <span>{snapshot.formattedTotal}</span>
              </div>
              <Button asChild className="w-full" onClick={onClose}>
                <Link href={paths.checkout}>{labels.checkout}</Link>
              </Button>
              <Button asChild variant="outline" className="w-full" onClick={onClose}>
                <Link href={paths.cart}>{labels.viewCart}</Link>
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button type="button" variant="ghost" onClick={onClose}>
                  {labels.continueShopping}
                </Button>
                <Button type="button" variant="ghost" disabled={pending} onClick={onClearCart}>
                  {labels.clear}
                </Button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <ShoppingCart className="h-12 w-12 text-muted-foreground" />
            <h3 className="mt-4 text-lg font-semibold">{labels.emptyTitle}</h3>
            <p className="mt-2 text-sm text-muted-foreground">{labels.emptyDescription}</p>
            <Button type="button" className="mt-5" onClick={onClose}>
              {labels.continueShopping}
            </Button>
          </div>
        )}
      </aside>
    </div>
  );
}

export function CartClearButton({
  label,
  successLabel,
  errorLabel
}: {
  label: string;
  successLabel: string;
  errorLabel: string;
}) {
  const router = useRouter();
  const { showToast } = useSiteToast();
  const { refreshCart } = useSiteCart();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      variant="outline"
      disabled={pending}
      onClick={() => {
        startTransition(async () => {
          try {
            await clearCartItems();
            await refreshCart();
            router.refresh();
            showToast({ type: "success", title: successLabel });
          } catch {
            showToast({ type: "error", title: errorLabel });
          }
        });
      }}
    >
      {label}
    </Button>
  );
}
