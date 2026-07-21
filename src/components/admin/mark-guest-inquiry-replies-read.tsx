"use client";

import { useEffect } from "react";
import { markGuestInquiryRepliesRead } from "@/lib/contact-actions";

export function MarkGuestInquiryRepliesRead({ id, returnTo }: { id: string; returnTo: string }) {
  useEffect(() => {
    const formData = new FormData();
    formData.set("id", id);
    formData.set("returnTo", returnTo);
    void markGuestInquiryRepliesRead(formData).catch(() => undefined);
  }, [id, returnTo]);

  return null;
}
