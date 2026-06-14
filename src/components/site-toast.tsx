"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { Button } from "@/components/ui/button";

type ToastType = "success" | "error" | "info";

type ToastAction = {
  label: string;
  href: string;
};

type ToastInput = {
  type?: ToastType;
  title: string;
  description?: string;
  action?: ToastAction;
  durationMs?: number;
};

type ToastMessage = ToastInput & {
  id: number;
  type: ToastType;
};

type SiteToastContextValue = {
  showToast: (toast: ToastInput) => void;
};

const SiteToastContext = createContext<SiteToastContextValue | null>(null);

const toastStyles: Record<ToastType, string> = {
  success: "border-green-200 bg-green-50 text-green-950",
  error: "border-red-200 bg-red-50 text-red-950",
  info: "border-blue-200 bg-blue-50 text-blue-950"
};

function ToastIcon({ type }: { type: ToastType }) {
  if (type === "success") {
    return <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-600" />;
  }
  if (type === "error") {
    return <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />;
  }

  return <Info className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />;
}

export function SiteToastProvider({ children }: { children: React.ReactNode }) {
  const t = useTranslations("common");
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((input: ToastInput) => {
    setToast({
      ...input,
      id: Date.now(),
      type: input.type ?? "info",
      durationMs: input.durationMs ?? 3500
    });
  }, []);

  useEffect(() => {
    if (!toast) {
      return;
    }

    const timeout = window.setTimeout(() => {
      setToast(null);
    }, toast.durationMs);

    return () => window.clearTimeout(timeout);
  }, [toast]);

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <SiteToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed right-4 top-24 z-[100] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-3 sm:right-6">
        {toast ? (
          <div
            role="status"
            aria-live="polite"
            className={`pointer-events-auto flex gap-3 rounded-xl border p-4 shadow-lg backdrop-blur ${toastStyles[toast.type]}`}
          >
            <ToastIcon type={toast.type} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{toast.title}</p>
              {toast.description ? (
                <p className="mt-1 text-sm opacity-80">{toast.description}</p>
              ) : null}
              {toast.action ? (
                <Button asChild size="sm" className="mt-3">
                  <Link href={toast.action.href}>{toast.action.label}</Link>
                </Button>
              ) : null}
            </div>
            <button
              type="button"
              className="rounded-md p-1 opacity-70 transition hover:bg-black/5 hover:opacity-100"
              aria-label={t("close")}
              onClick={() => setToast(null)}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : null}
      </div>
    </SiteToastContext.Provider>
  );
}

export function useSiteToast() {
  const context = useContext(SiteToastContext);

  if (!context) {
    throw new Error("useSiteToast must be used within SiteToastProvider");
  }

  return context;
}
