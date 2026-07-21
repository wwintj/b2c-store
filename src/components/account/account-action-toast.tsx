"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, X, XCircle } from "lucide-react";

export function AccountActionToast({
  type,
  message,
  closeLabel,
  clearQueryParams = []
}: {
  type: "success" | "error";
  message: string;
  closeLabel: string;
  clearQueryParams?: string[];
}) {
  const [visible, setVisible] = useState(Boolean(message));
  const clearKey = clearQueryParams.join(",");

  useEffect(() => {
    if (!message) return;
    setVisible(true);
    if (clearKey) {
      const url = new URL(window.location.href);
      let changed = false;
      for (const key of clearKey.split(",")) {
        if (url.searchParams.has(key)) {
          url.searchParams.delete(key);
          changed = true;
        }
      }
      if (changed) window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    }
    const timeout = window.setTimeout(() => setVisible(false), 4000);
    return () => window.clearTimeout(timeout);
  }, [clearKey, message]);

  if (!visible || !message) return null;
  const success = type === "success";
  return (
    <div className="fixed inset-x-4 top-4 z-[100] mx-auto max-w-sm rounded-xl border bg-card p-4 shadow-lg sm:left-auto sm:right-6 sm:mx-0" role={success ? "status" : "alert"} aria-live={success ? "polite" : "assertive"}>
      <div className="flex gap-3">
        {success ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-600" /> : <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />}
        <p className="min-w-0 flex-1 text-sm font-medium">{message}</p>
        <button type="button" className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label={closeLabel} onClick={() => setVisible(false)}><X className="h-4 w-4" /></button>
      </div>
    </div>
  );
}
