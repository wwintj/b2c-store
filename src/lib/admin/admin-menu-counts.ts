import "server-only";

import { prisma } from "@/lib/prisma";

export type AdminMenuCounts = {
  contactMessages: number;
  orders: number;
};

export async function getAdminMenuCounts(): Promise<AdminMenuCounts> {
  const [contactMessages, orders] = await Promise.all([
    prisma.contactMessage.count({
      where: { status: "new" }
    }),
    prisma.order.count({
      where: {
        deletedAt: null,
        status: { notIn: ["completed", "cancelled"] },
        OR: [{ status: "pending" }, { paymentStatus: "unpaid" }, { paymentReviewStatus: "submitted" }]
      }
    })
  ]);

  return { contactMessages, orders };
}
