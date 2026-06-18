import "server-only";

import { prisma } from "@/lib/prisma";

export type AdminMenuCounts = {
  contactMessages: number;
  orders: number;
  reviews: number;
};

export async function getAdminMenuCounts(): Promise<AdminMenuCounts> {
  const [newContactMessages, unreadCustomerReplies, orders, pendingReviews, pendingReviewEdits] = await Promise.all([
    prisma.contactMessage.count({
      where: { status: "new" }
    }),
    prisma.contactMessageReply.count({
      where: {
        isInternal: false,
        senderType: "customer",
        readByAdminAt: null,
        contactMessage: {
          status: { not: "archived" }
        }
      }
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

  return { contactMessages: newContactMessages + unreadCustomerReplies, orders, reviews: pendingReviews + pendingReviewEdits };
}
