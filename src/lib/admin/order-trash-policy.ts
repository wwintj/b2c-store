export type OrderTrashCandidate = {
  status: string;
  paymentStatus: string;
  paymentReviewStatus: string | null;
  inventoryDeductedAt: Date | null;
};

export function canMoveOrderToTrash(order: OrderTrashCandidate) {
  if (order.status === "completed" || order.status === "cancelled") return true;
  return (
    order.status === "pending" &&
    order.paymentStatus === "unpaid" &&
    order.paymentReviewStatus !== "submitted" &&
    order.inventoryDeductedAt === null
  );
}
