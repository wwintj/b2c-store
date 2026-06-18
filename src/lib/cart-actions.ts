"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import {
  cartSessionCookieName,
  getCartSessionId,
  getCartSummary,
  getCurrentCartId
} from "@/lib/cart";
import type { Locale } from "@/i18n/routing";
import { canAddInventoryQuantity } from "@/lib/inventory";
import { prisma } from "@/lib/prisma";
import { getCartSettings } from "@/lib/settings/cart-settings";

function clampQuantity(value: unknown) {
  const quantity = Number(value);
  if (!Number.isFinite(quantity)) {
    return 1;
  }

  return Math.max(1, Math.min(99, Math.floor(quantity)));
}

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function revalidateCartPaths() {
  revalidatePath("/");
  revalidatePath("/products");
  revalidatePath("/cart");
}

export async function addToCart(input: {
  productId: string;
  quantity?: number;
}) {
  const cartSettings = await getCartSettings();
  if (!cartSettings.enabled) {
    return { ok: false, message: "cart_disabled" };
  }

  const productId = input.productId.trim();
  const quantity = clampQuantity(input.quantity ?? 1);
  const product = await prisma.product.findFirst({
    where: {
      id: productId,
      status: "ACTIVE",
      deletedAt: null
    },
    select: {
      id: true,
      slug: true,
      stockQuantity: true,
      trackInventory: true,
      allowBackorder: true,
      lowStockThreshold: true
    }
  });

  if (!product) {
    return { ok: false, message: "product_unavailable" };
  }

  const session = await auth();
  const cartId = await getCurrentCartId({
    userId: session?.user?.id,
    create: true
  });

  if (!cartId) {
    return { ok: false, message: "cart_unavailable" };
  }

  const existing = await prisma.cartItem.findFirst({
    where: {
      cartId,
      productId,
      variantId: null
    },
    select: {
      id: true,
      quantity: true
    }
  });

  const nextQuantity = existing ? existing.quantity + quantity : quantity;
  const inventoryCheck = canAddInventoryQuantity({ product }, nextQuantity);
  if (!inventoryCheck.ok) {
    return { ok: false, message: "not_enough_stock", available: inventoryCheck.available };
  }

  if (existing) {
    await prisma.cartItem.update({
      where: { id: existing.id },
      data: {
        quantity: Math.min(99, nextQuantity)
      }
    });
  } else {
    await prisma.cartItem.create({
      data: {
        cartId,
        productId,
        quantity
      }
    });
  }

  revalidateCartPaths();
  return { ok: true };
}

export async function getCartSnapshot(locale: Locale = "zh") {
  const session = await auth();
  const cart = await getCartSummary({
    userId: session?.user?.id,
    locale
  });

  return {
    items: cart.items.map((item) => ({
      id: item.id,
      slug: item.slug,
      title: item.title,
      imageUrl: item.imageUrl,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      subtotal: item.subtotal
    })),
    itemCount: cart.itemCount,
    formattedTotal: cart.formattedTotal
  };
}

export async function setCartItemQuantity(input: {
  itemId: string;
  quantity: number;
}) {
  const session = await auth();
  const cartId = await getCurrentCartId({
    userId: session?.user?.id,
    create: false
  });
  const itemId = input.itemId.trim();
  const quantity = clampQuantity(input.quantity);

  if (cartId && itemId) {
    const item = await prisma.cartItem.findFirst({
      where: { id: itemId, cartId },
      include: {
        product: {
          select: {
            id: true,
            slug: true,
            stockQuantity: true,
            trackInventory: true,
            allowBackorder: true,
            lowStockThreshold: true
          }
        },
        variant: {
          select: {
            id: true,
            productId: true,
            stockQuantity: true,
            trackInventory: true,
            allowBackorder: true,
            lowStockThreshold: true
          }
        }
      }
    });

    if (!item) {
      return { ok: false, message: "not_found" };
    }

    const inventoryCheck = canAddInventoryQuantity(item, quantity);
    if (!inventoryCheck.ok) {
      return { ok: false, message: "not_enough_stock", available: inventoryCheck.available };
    }

    await prisma.cartItem.updateMany({
      where: {
        id: itemId,
        cartId
      },
      data: { quantity }
    });
  }

  revalidateCartPaths();
  return { ok: true };
}

export async function updateCartItemQuantity(formData: FormData) {
  await setCartItemQuantity({
    itemId: text(formData.get("itemId")),
    quantity: clampQuantity(formData.get("quantity"))
  });
}

export async function removeCartItemById(itemId: string) {
  const session = await auth();
  const cartId = await getCurrentCartId({
    userId: session?.user?.id,
    create: false
  });
  const normalizedItemId = itemId.trim();

  if (cartId && normalizedItemId) {
    await prisma.cartItem.deleteMany({
      where: {
        id: normalizedItemId,
        cartId
      }
    });
  }

  revalidateCartPaths();
  return { ok: true };
}

export async function removeCartItem(formData: FormData) {
  await removeCartItemById(text(formData.get("itemId")));
}

export async function clearCartItems() {
  const session = await auth();
  const cartId = await getCurrentCartId({
    userId: session?.user?.id,
    create: false
  });

  if (cartId) {
    await prisma.cartItem.deleteMany({
      where: { cartId }
    });
  }

  revalidateCartPaths();
  return { ok: true };
}

export async function clearCart() {
  await clearCartItems();
}

export async function mergeGuestCartIntoUserCart() {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false };
  }

  const guestSessionId = await getCartSessionId({ create: false });
  if (!guestSessionId) {
    return { ok: true };
  }

  const guestCart = await prisma.cart.findUnique({
    where: { sessionId: guestSessionId },
    include: {
      items: true
    }
  });

  if (!guestCart) {
    return { ok: true };
  }

  const userCart = await prisma.cart.upsert({
    where: { userId: session.user.id },
    create: { userId: session.user.id },
    update: {},
    select: { id: true }
  });

  for (const item of guestCart.items) {
    const existing = await prisma.cartItem.findFirst({
      where: {
        cartId: userCart.id,
        productId: item.productId,
        variantId: item.variantId
      },
      select: {
        id: true,
        quantity: true
      }
    });

    if (existing) {
      await prisma.cartItem.update({
        where: { id: existing.id },
        data: {
          quantity: Math.min(99, existing.quantity + item.quantity)
        }
      });
    } else {
      await prisma.cartItem.create({
        data: {
          cartId: userCart.id,
          productId: item.productId,
          variantId: item.variantId,
          quantity: item.quantity
        }
      });
    }
  }

  await prisma.cart.delete({
    where: { id: guestCart.id }
  });

  const cookieStore = await cookies();
  cookieStore.delete(cartSessionCookieName);
  revalidateCartPaths();

  return { ok: true };
}
