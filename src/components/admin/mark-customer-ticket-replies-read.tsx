"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { markCustomerTicketRepliesRead } from "@/lib/admin/customer-ticket-actions";

export function MarkCustomerTicketRepliesRead({ id, returnTo }: { id: string; returnTo: string }) {
  const router = useRouter();

  useEffect(() => {
    const formData = new FormData();
    formData.set("ticketId", id);
    formData.set("returnTo", returnTo);
    void markCustomerTicketRepliesRead(formData)
      .then(() => {
        router.refresh();
      })
      .catch(() => undefined);
  }, [id, returnTo, router]);

  return null;
}
