"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { mergeGuestCartIntoUserCart } from "@/lib/cart-actions";

export function OAuthLoginComplete({
  callbackUrl,
  completingLabel,
  cartMergeWarningLabel
}: {
  callbackUrl: string;
  completingLabel: string;
  cartMergeWarningLabel: string;
}) {
  const router = useRouter();
  const started = useRef(false);
  const [warning, setWarning] = useState("");

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;

    const completeSignIn = async () => {
      try {
        const result = await mergeGuestCartIntoUserCart();
        if (!result.ok) {
          throw new Error("Guest cart merge did not complete.");
        }

        if (!cancelled) {
          router.replace(callbackUrl);
          router.refresh();
        }
      } catch {
        if (cancelled) return;
        setWarning(cartMergeWarningLabel);
        timeoutId = setTimeout(() => {
          router.replace(callbackUrl);
          router.refresh();
        }, 1500);
      }
    };

    void completeSignIn();

    return () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [callbackUrl, cartMergeWarningLabel, router]);

  return (
    <div className="space-y-3 text-center" role="status" aria-live="polite">
      <p className="text-sm text-muted-foreground">{completingLabel}</p>
      {warning ? (
        <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100">
          {warning}
        </p>
      ) : null}
    </div>
  );
}
