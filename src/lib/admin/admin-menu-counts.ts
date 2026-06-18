import "server-only";

import { prisma } from "@/lib/prisma";

export type AdminMenuCounts = {
  contactMessages: number;
  orders: number;
  reviews: number;
};

export async function getAdminMenuCounts(): Promise<AdminMenuCounts> {
  const [contactMessages, orders, pendingReviews, pendingReviewEdits] = await Promise.all([
    prisma.contactMessage.count({
      where: { status: "new" }
    }),
    prisma.order.count({
      where: {
        deletedAt: null,
        status: { notIn: ["completed", "cancelled"] },
        OR: [{ status: "pending" }, { paymentStatus: "unpaid" }, { paymentReviewStatus: "submitted" }]
      }
    }),
    prisma.productReview.count({
      where: { status: "pending" }
    }),
    prisma.productReviewEditRequest.count({
      where: { status: "pending" }
    })
  ]);

  return { contactMessages, orders, reviews: pendingReviews + pendingReviewEdits };
}
