"use client";

import { useEffect } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { useSiteToast } from "@/components/site-toast";

export function CheckoutErrorToast({
  error,
  messages
}: {
  error?: string;
  messages: Record<string, string>;
}) {
  const { showToast } = useSiteToast();

  useEffect(() => {
    if (!error) {
      return;
    }

    if (error.startsWith("stock:")) {
      const [, productName = "", count = "0"] = error.split(":");
      const template = messages.stock || messages.failed;
      showToast({
        type: "error",
        title: template
          .replace("{product}", decodeURIComponent(productName))
          .replace("{count}", decodeURIComponent(count))
      });
      return;
    }

    showToast({
      type: "error",
      title: messages[error] ?? messages.failed
    });
  }, [error, messages, showToast]);

  return null;
}

export function PlaceOrderButton({ label, pendingLabel }: { label: string; pendingLabel: string }) {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" size="lg" className="w-full" disabled={pending}>
      {pending ? pendingLabel : label}
    </Button>
  );
}
