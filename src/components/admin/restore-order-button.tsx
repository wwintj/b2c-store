"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { restoreAdminOrder } from "@/lib/admin/order-actions";

function RestoreButton({ compact }: { compact: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size={compact ? "sm" : "default"} variant="outline" disabled={pending}>
      {pending ? "恢复中..." : "恢复订单"}
    </Button>
  );
}

export function RestoreOrderButton({
  orderId,
  returnTo,
  compact = false
}: {
  orderId: string;
  returnTo: string;
  compact?: boolean;
}) {
  return (
    <form action={restoreAdminOrder}>
      <input type="hidden" name="id" value={orderId} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <RestoreButton compact={compact} />
    </form>
  );
}
