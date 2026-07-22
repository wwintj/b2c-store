import { Prisma } from "@prisma/client";
import { consumeOrderCouponReservation } from "@/lib/coupons/coupon-lifecycle";
import { deductInventoryForOrder } from "@/lib/inventory";
import { resolvePaidOrderRestoration } from "@/lib/payments/order-payment-restoration";

type PaidOrderUpdates = {
  status?: string;
  paymentReviewStatus?: string;
  paymentReviewedAt?: Date | null;
  paymentReviewNote?: string | null;
  adminNote?: string | null;
};

export async function lockOrderForUpdate(client: Prisma.TransactionClient, orderId: string) {
  const locked = await client.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT id FROM orders WHERE id = ${orderId} LIMIT 1 FOR UPDATE
  `);
  if (!locked[0]) return null;
  return client.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      orderNumber: true,
      email: true,
      name: true,
      currency: true,
      totalAmount: true,
      status: true,
      paymentStatus: true,
      paymentProvider: true,
      paymentReference: true,
      paidAt: true,
      paymentReviewStatus: true,
      paymentReviewedAt: true,
      paymentReviewNote: true,
      adminNote: true,
      inventoryDeductedAt: true,
      deletedAt: true
    }
  });
}

export async function transitionOrderToPaidInTransaction({
  client,
  orderId,
  source,
  provider,
  reference,
  orderUpdates = {},
  restoreDeletedOrder = false,
  now = new Date()
}: {
  client: Prisma.TransactionClient;
  orderId: string;
  source: string;
  provider?: string | null;
  reference?: string | null;
  orderUpdates?: PaidOrderUpdates;
  restoreDeletedOrder?: boolean;
  now?: Date;
}) {
  // Existing-order lifecycle lock order: Order -> Coupon -> CustomerUsage -> Redemption -> Inventory.
  const order = await lockOrderForUpdate(client, orderId);
  const restoration = order
    ? resolvePaidOrderRestoration({ deletedAt: order.deletedAt, status: order.status, restoreDeletedOrder })
    : { restoredFromTrash: false, previousDeletedAt: null, nextStatus: "" };
  const baseResult = {
    restoredFromTrash: false,
    previousDeletedAt: restoration.previousDeletedAt,
    latePayment: false,
    couponLatePayment: false
  };
  if (!order || (order.deletedAt && !restoreDeletedOrder) || order.paymentStatus === "paid") {
    return { changed: false as const, order, ...baseResult };
  }

  const updatedOrder = await client.order.update({
    where: { id: orderId },
    data: {
      ...orderUpdates,
      ...(restoration.restoredFromTrash
        ? { deletedAt: null, status: restoration.nextStatus }
        : {}),
      paymentStatus: "paid",
      paymentProvider: provider === undefined ? order.paymentProvider : provider,
      paymentReference: reference === undefined ? order.paymentReference : reference,
      paidAt: now
    },
    select: {
      id: true,
      orderNumber: true,
      email: true,
      name: true,
      currency: true,
      totalAmount: true,
      status: true,
      paymentStatus: true,
      paymentProvider: true,
      paymentReference: true,
      paidAt: true,
      paymentReviewStatus: true,
      paymentReviewedAt: true,
      paymentReviewNote: true,
      adminNote: true,
      deletedAt: true
    }
  });
  const couponTransition = await consumeOrderCouponReservation({
    client,
    orderId,
    source,
    latePaymentContext: {
      orderWasDeleted: restoration.restoredFromTrash,
      previousDeletedAt: restoration.previousDeletedAt
    }
  });
  await deductInventoryForOrder(client, orderId);

  const couponLatePayment = Boolean(couponTransition.latePayment);
  const latePayment = couponLatePayment || restoration.restoredFromTrash || order.status === "cancelled";
  const auditMetadata = {
    provider: updatedOrder.paymentProvider,
    reference: updatedOrder.paymentReference,
    previousDeletedAt: restoration.previousDeletedAt?.toISOString() ?? null,
    previousStatus: order.status,
    couponLatePayment,
    source
  } satisfies Prisma.InputJsonObject;

  if (restoration.restoredFromTrash) {
    await client.auditLog.create({
      data: {
        action: "restore_trashed_order_after_payment",
        entityType: "order",
        entityId: order.id,
        entityLabel: order.orderNumber,
        beforeJson: {
          deletedAt: restoration.previousDeletedAt?.toISOString() ?? null,
          status: order.status,
          paymentStatus: order.paymentStatus
        },
        afterJson: {
          deletedAt: null,
          status: updatedOrder.status,
          paymentStatus: updatedOrder.paymentStatus
        },
        metadata: auditMetadata
      }
    });
  }
  if (latePayment) {
    await client.auditLog.create({
      data: {
        action: "late_payment_received",
        entityType: "order",
        entityId: order.id,
        entityLabel: order.orderNumber,
        metadata: auditMetadata
      }
    });
  }

  return {
    changed: true as const,
    order: updatedOrder,
    previousOrder: order,
    restoredFromTrash: restoration.restoredFromTrash,
    previousDeletedAt: restoration.previousDeletedAt,
    latePayment,
    couponLatePayment
  };
}
