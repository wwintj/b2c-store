"use client";

import { useEffect } from "react";
import { useSiteToast } from "@/components/site-toast";

export function AddressStatusToast({
  status,
  messages
}: {
  status?: string;
  messages: Record<string, string>;
}) {
  const { showToast } = useSiteToast();

  useEffect(() => {
    if (!status) return;

    const isError = status.startsWith("error:");
    const key = isError ? status.replace("error:", "") : status;
    showToast({
      type: isError ? "error" : "success",
      title: messages[key] ?? messages.failed
    });
  }, [messages, showToast, status]);

  return null;
}
