"use server";

import type { Order, OrderItem } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type SerializedOrderItem = Omit<
  OrderItem,
  "createdAt" | "unitPrice" | "totalPrice" | "digitalExpiresAt" | "digitalDeliveredAt" | "serviceScheduledAt" | "serviceCompletedAt"
> & {
  createdAt: string;
  unitPrice: string;
  totalPrice: string;
  digitalExpiresAt: string | null;
  digitalDeliveredAt: string | null;
  serviceScheduledAt: string | null;
  serviceCompletedAt: string | null;
};

type SerializedOrder = Omit<
  Order,
  | "createdAt"
  | "updatedAt"
  | "paidAt"
  | "paymentSubmittedAt"
  | "paymentReviewedAt"
  | "inventoryDeductedAt"
  | "shippedAt"
  | "deletedAt"
  | "subtotalAmount"
  | "shippingAmount"
  | "taxAmount"
  | "discountAmount"
  | "totalAmount"
> & {
  createdAt: string;
  updatedAt: string;
  paidAt: string | null;
  paymentSubmittedAt: string | null;
  paymentReviewedAt: string | null;
  inventoryDeductedAt: string | null;
  shippedAt: string | null;
  deletedAt: string | null;
  subtotalAmount: string;
  shippingAmount: string;
  taxAmount: string;
  discountAmount: string;
  totalAmount: string;
  items: SerializedOrderItem[];
};

export type LookupGuestOrderResult =
  | {
      ok: false;
      error: "order_not_found";
    }
  | {
      ok: true;
      order: SerializedOrder;
    };

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export async function lookupGuestOrder(formData: FormData): Promise<LookupGuestOrderResult> {
  const orderNumber = text(formData.get("orderNumber")).toUpperCase();
  const email = text(formData.get("email")).toLowerCase();

  if (!orderNumber || !email || !isValidEmail(email)) {
    return {
      ok: false,
      error: "order_not_found" as const
    };
  }

  const order = await prisma.order.findFirst({
    where: {
      orderNumber,
      email,
      deletedAt: null
    },
    include: {
      items: {
        orderBy: { createdAt: "asc" }
      }
    }
  });

  if (!order) {
    return {
      ok: false,
      error: "order_not_found" as const
    };
  }

  return {
    ok: true,
    order: {
      ...order,
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
      paidAt: order.paidAt?.toISOString() ?? null,
      paymentSubmittedAt: order.paymentSubmittedAt?.toISOString() ?? null,
      paymentReviewedAt: order.paymentReviewedAt?.toISOString() ?? null,
      inventoryDeductedAt: order.inventoryDeductedAt?.toISOString() ?? null,
      shippedAt: order.shippedAt?.toISOString() ?? null,
      deletedAt: order.deletedAt?.toISOString() ?? null,
      subtotalAmount: order.subtotalAmount.toString(),
      shippingAmount: order.shippingAmount.toString(),
      taxAmount: order.taxAmount.toString(),
      discountAmount: order.discountAmount.toString(),
      totalAmount: order.totalAmount.toString(),
      items: order.items.map((item) => ({
        ...item,
        createdAt: item.createdAt.toISOString(),
        unitPrice: item.unitPrice.toString(),
        totalPrice: item.totalPrice.toString(),
        digitalExpiresAt: item.digitalExpiresAt?.toISOString() ?? null,
        digitalDeliveredAt: item.digitalDeliveredAt?.toISOString() ?? null,
        serviceScheduledAt: item.serviceScheduledAt?.toISOString() ?? null,
        serviceCompletedAt: item.serviceCompletedAt?.toISOString() ?? null
      }))
    }
  };
}
