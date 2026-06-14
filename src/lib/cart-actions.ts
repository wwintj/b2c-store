"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { getCurrentCartId } from "@/lib/cart";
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
      status: "ACTIVE"
    },
    select: { id: true }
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

  if (existing) {
    await prisma.cartItem.update({
      where: { id: existing.id },
      data: {
        quantity: Math.min(99, existing.quantity + quantity)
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

export async function updateCartItemQuantity(formData: FormData) {
  const session = await auth();
  const cartId = await getCurrentCartId({
    userId: session?.user?.id,
    create: false
  });
  const itemId = text(formData.get("itemId"));
  const quantity = clampQuantity(formData.get("quantity"));

  if (cartId && itemId) {
    await prisma.cartItem.updateMany({
      where: {
        id: itemId,
        cartId
      },
      data: { quantity }
    });
  }

  revalidateCartPaths();
}

export async function removeCartItem(formData: FormData) {
  const session = await auth();
  const cartId = await getCurrentCartId({
    userId: session?.user?.id,
    create: false
  });
  const itemId = text(formData.get("itemId"));

  if (cartId && itemId) {
    await prisma.cartItem.deleteMany({
      where: {
        id: itemId,
        cartId
      }
    });
  }

  revalidateCartPaths();
}

export async function clearCart() {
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
}
