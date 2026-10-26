import type { Prisma, PrismaClient } from "@prisma/client";
import { adminUrl, notifyAdmin } from "@/lib/notifications";

type ProductInventory = {
  id: string;
  slug: string;
  stockQuantity: number;
  trackInventory: boolean;
  allowBackorder: boolean;
  lowStockThreshold: number;
};

type VariantInventory = {
  id: string;
  productId: string;
  stockQuantity: number;
  trackInventory: boolean;
  allowBackorder: boolean;
  lowStockThreshold: number;
};

type InventoryItem = {
  product: ProductInventory & {
    translations?: Array<{ locale: string; name: string }>;
  };
  variant?: VariantInventory | null;
};

type Tx = Prisma.TransactionClient | PrismaClient;

export type InventoryStatus = "in_stock" | "low_stock" | "out_of_stock" | "not_tracked" | "backorder";

export function getInventoryStatus(item: InventoryItem): InventoryStatus {
  const source = item.variant ?? item.product;
  if (!source.trackInventory) return "not_tracked";
  if (source.stockQuantity <= 0) return source.allowBackorder ? "backorder" : "out_of_stock";
  if (source.stockQuantity <= source.lowStockThreshold) return "low_stock";
  return "in_stock";
}

export function getAvailableStock(item: InventoryItem) {
  const source = item.variant ?? item.product;
  return source.trackInventory && !source.allowBackorder ? source.stockQuantity : 99;
}

export function canAddInventoryQuantity(item: InventoryItem, quantity: number) {
  const source = item.variant ?? item.product;
  if (!source.trackInventory || source.allowBackorder) {
    return { ok: true as const };
  }

  if (quantity > source.stockQuantity) {
    return {
      ok: false as const,
      available: Math.max(0, source.stockQuantity)
    };
  }

  return { ok: true as const };
}

function productName(product: InventoryItem["product"]) {
  return product.translations?.find((item) => item.locale === "zh")?.name ??
    product.translations?.find((item) => item.locale === "en")?.name ??
    product.translations?.[0]?.name ??
    product.slug;
}

export async function validateCartInventory(tx: Tx, cartId: string) {
  const items = await tx.cartItem.findMany({
    where: { cartId },
    include: {
      product: {
        select: {
          id: true,
          slug: true,
          stockQuantity: true,
          trackInventory: true,
          allowBackorder: true,
          lowStockThreshold: true,
          translations: {
            select: {
              locale: true,
              name: true
            }
          }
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

  for (const item of items) {
    const result = canAddInventoryQuantity(item, item.quantity);
    if (!result.ok) {
      return {
        ok: false as const,
        productName: productName(item.product),
        available: result.available
      };
    }
  }

  return { ok: true as const };
}

async function notifyLowStock(product: ProductInventory, currentStock: number, threshold: number) {
  if (currentStock > threshold) return;

  await notifyAdmin("payment_status_changed", {
    subject: `商品低库存：${product.slug}`,
    text: [
      "⚠️ 商品低库存",
      "",
      `商品：${product.slug}`,
      `当前库存：${currentStock}`,
      `低库存阈值：${threshold}`,
      "",
      `后台查看：${adminUrl(`/admin/products/${product.id}/edit`)}`
    ].join("\n")
  });
}

export async function deductInventoryForOrder(tx: Tx, orderId: string) {
  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      inventoryDeductedAt: true,
      items: {
        select: {
          productId: true,
          quantity: true
        }
      }
    }
  });

  if (!order || order.inventoryDeductedAt) {
    return;
  }

  const lowStockChecks: Array<Promise<void>> = [];

  for (const item of order.items) {
    if (!item.productId) continue;

    const product = await tx.product.findUnique({
      where: { id: item.productId },
      select: {
        id: true,
        slug: true,
        stockQuantity: true,
        trackInventory: true,
        allowBackorder: true,
        lowStockThreshold: true
      }
    });
    if (!product || !product.trackInventory) continue;

    // Decrement atomically so concurrent payments for the same product cannot overwrite each other.
    const decremented = await tx.product.updateMany({
      where: product.allowBackorder
        ? { id: product.id }
        : { id: product.id, stockQuantity: { gte: item.quantity } },
      data: { stockQuantity: { decrement: item.quantity } }
    });

    if (decremented.count === 0) {
      // Payment is already captured, so record the oversell instead of failing the payment.
      await tx.product.updateMany({
        where: { id: product.id, stockQuantity: { gt: 0 } },
        data: { stockQuantity: 0 }
      });
      console.warn("Inventory oversold after payment", {
        orderId: order.id,
        productId: product.id,
        quantity: item.quantity
      });
    }

    const updated = await tx.product.findUnique({
      where: { id: product.id },
      select: { stockQuantity: true }
    });
    lowStockChecks.push(notifyLowStock(product, updated?.stockQuantity ?? 0, product.lowStockThreshold));
  }

  await tx.order.update({
    where: { id: order.id },
    data: { inventoryDeductedAt: new Date() }
  });

  await Promise.allSettled(lowStockChecks);
}

export async function restoreInventoryForOrder(tx: Tx, orderId: string) {
  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      inventoryDeductedAt: true,
      items: {
        select: {
          productId: true,
          quantity: true
        }
      }
    }
  });

  if (!order?.inventoryDeductedAt) {
    return;
  }

  for (const item of order.items) {
    if (!item.productId) continue;

    await tx.product.updateMany({
      where: { id: item.productId, trackInventory: true },
      data: { stockQuantity: { increment: item.quantity } }
    });
  }

  await tx.order.update({
    where: { id: order.id },
    data: { inventoryDeductedAt: null }
  });
}
