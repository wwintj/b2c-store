import { Prisma } from "@prisma/client";
import { consumeOrderCouponReservation } from "@/lib/coupons/coupon-lifecycle";
import { deductInventoryForOrder } from "@/lib/inventory";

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
  now = new Date()
}: {
  client: Prisma.TransactionClient;
  orderId: string;
  source: string;
  provider?: string | null;
  reference?: string | null;
  orderUpdates?: PaidOrderUpdates;
  now?: Date;
}) {
  // Existing-order lifecycle lock order: Order -> Coupon -> CustomerUsage -> Redemption -> Inventory.
  const order = await lockOrderForUpdate(client, orderId);
  if (!order || order.deletedAt || order.paymentStatus === "paid") {
    return { changed: false as const, order };
  }

  const updatedOrder = await client.order.update({
    where: { id: orderId },
    data: {
      ...orderUpdates,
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
  await consumeOrderCouponReservation({ client, orderId, source });
  await deductInventoryForOrder(client, orderId);

  return { changed: true as const, order: updatedOrder, previousOrder: order };
}
