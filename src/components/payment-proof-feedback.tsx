"use client";

import { useEffect } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { useSiteToast } from "@/components/site-toast";

export function PaymentProofToast({
  status,
  messages
}: {
  status?: string;
  messages: Record<string, string>;
}) {
  const { showToast } = useSiteToast();

  useEffect(() => {
    if (!status) {
      return;
    }

    const isSuccess = status === "proofSubmitted" || status === "proofSkipped";
    showToast({
      type: isSuccess ? "success" : "error",
      title: messages[status] ?? messages.failed
    });
  }, [messages, showToast, status]);

  return null;
}

export function SubmitPaymentProofButton({
  label,
  pendingLabel
}: {
  label: string;
  pendingLabel: string;
}) {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" className="w-full" disabled={pending}>
      {pending ? pendingLabel : label}
    </Button>
  );
}
