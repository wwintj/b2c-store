"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { markCustomerTicketAdminRepliesRead } from "@/lib/contact-actions";

export function MarkCustomerTicketAdminRepliesRead({ id }: { id: string }) {
  const router = useRouter();

  useEffect(() => {
    const formData = new FormData();
    formData.set("id", id);
    void markCustomerTicketAdminRepliesRead(formData)
      .then(() => {
        router.refresh();
      })
      .catch(() => undefined);
  }, [id, router]);

  return null;
}
