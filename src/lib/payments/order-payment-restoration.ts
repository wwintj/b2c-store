export function resolvePaidOrderRestoration({
  deletedAt,
  status,
  restoreDeletedOrder
}: {
  deletedAt: Date | null;
  status: string;
  restoreDeletedOrder: boolean;
}) {
  const restoredFromTrash = Boolean(deletedAt && restoreDeletedOrder);
  return {
    restoredFromTrash,
    previousDeletedAt: deletedAt,
    nextStatus: restoredFromTrash && status === "pending" ? "confirmed" : status
  };
}
