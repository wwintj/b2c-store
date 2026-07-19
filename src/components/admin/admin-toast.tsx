"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, X, XCircle } from "lucide-react";

export function AdminToast({
  type = "success",
  message,
  clearQueryParams = []
}: {
  type?: "success" | "error";
  message?: string;
  clearQueryParams?: string[];
}) {
  const [visible, setVisible] = useState(Boolean(message));
  const clearQueryParamsKey = clearQueryParams.join(",");

  useEffect(() => {
    if (!message) {
      return;
    }

    setVisible(true);
    const queryParamsToClear = clearQueryParamsKey ? clearQueryParamsKey.split(",") : [];
    if (queryParamsToClear.length) {
      const url = new URL(window.location.href);
      let changed = false;
      for (const key of queryParamsToClear) {
        if (url.searchParams.has(key)) {
          url.searchParams.delete(key);
          changed = true;
        }
      }
      if (changed) window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    }
    const timeout = window.setTimeout(() => setVisible(false), 3500);
    return () => window.clearTimeout(timeout);
  }, [clearQueryParamsKey, message]);

  if (!message || !visible) {
    return null;
  }

  const isSuccess = type === "success";

  return (
    <div className="fixed right-6 top-6 z-[100] w-[calc(100vw-3rem)] max-w-sm rounded-xl border bg-card p-4 shadow-lg" role={isSuccess ? "status" : "alert"} aria-live={isSuccess ? "polite" : "assertive"}>
      <div className="flex gap-3">
        {isSuccess ? (
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-600" />
        ) : (
          <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
        )}
        <p className="min-w-0 flex-1 text-sm font-medium">{message}</p>
        <button
          type="button"
          className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="关闭"
          onClick={() => setVisible(false)}
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
