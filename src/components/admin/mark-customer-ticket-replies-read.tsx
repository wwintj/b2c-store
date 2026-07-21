"use client";

import { useEffect } from "react";
import { markCustomerTicketRepliesRead } from "@/lib/admin/customer-ticket-actions";

export function MarkCustomerTicketRepliesRead({ id, returnTo }: { id: string; returnTo: string }) {
  useEffect(() => {
    const formData = new FormData();
    formData.set("ticketId", id);
    formData.set("returnTo", returnTo);
    void markCustomerTicketRepliesRead(formData).catch(() => undefined);
  }, [id, returnTo]);
  return null;
}
