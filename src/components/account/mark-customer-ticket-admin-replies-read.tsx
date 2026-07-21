"use client";

import { useEffect } from "react";
import { markCustomerTicketAdminRepliesRead } from "@/lib/contact-actions";

export function MarkCustomerTicketAdminRepliesRead({ id }: { id: string }) {
  useEffect(() => {
    const formData = new FormData();
    formData.set("id", id);
    void markCustomerTicketAdminRepliesRead(formData).catch(() => undefined);
  }, [id]);
  return null;
}
