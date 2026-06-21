"use client";

import { useState, useTransition } from "react";
import { usePathname } from "next/navigation";
import { subscribeToEmailList } from "@/lib/email-subscription-actions";
import { useSiteToast } from "@/components/site-toast";

type Copy = { title: string; description: string; placeholder: string; buttonText: string; successMessage: string; duplicateMessage: string; errorMessage: string; privacyText: string };

export function EmailSubscriptionForm({ locale, source, sourcePath, sourcePostId, copy, compact = false }: { locale: string; source: string; sourcePath: string; sourcePostId?: string; copy: Copy; compact?: boolean }) {
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const { showToast } = useSiteToast();

  return (
    <section className={compact ? "rounded-xl border bg-background/80 p-5" : "rounded-2xl border bg-gradient-to-br from-slate-50 to-amber-50 p-6 sm:p-8"}>
      <div className={compact ? "space-y-3" : "mx-auto max-w-3xl text-center"}>
        <h2 className="break-words text-xl font-semibold sm:text-2xl">{copy.title}</h2>
        <p className="mt-2 break-words text-sm leading-6 text-muted-foreground">{copy.description}</p>
        <form className="mt-5 flex flex-col gap-3 sm:flex-row" onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const data = new FormData(form);
          startTransition(async () => {
            try {
              const result = await subscribeToEmailList(data);
              const text = result.code === "duplicate" ? copy.duplicateMessage : result.ok ? copy.successMessage : copy.errorMessage;
              setMessage(text);
              showToast({ type: result.ok ? "success" : "error", title: text });
              if (result.ok && result.code !== "duplicate") form.reset();
            } catch {
              setMessage(copy.errorMessage);
              showToast({ type: "error", title: copy.errorMessage });
            }
          });
        }}>
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="source" value={source} />
          <input type="hidden" name="sourcePath" value={pathname || sourcePath} />
          <input type="hidden" name="sourcePostId" value={sourcePostId ?? ""} />
          <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
          <input name="email" type="email" required maxLength={320} autoComplete="email" placeholder={copy.placeholder} aria-label={copy.placeholder} className="h-12 min-w-0 flex-1 rounded-md border bg-background px-4 text-base outline-none ring-offset-background focus:ring-2 focus:ring-primary" />
          <button type="submit" disabled={pending} className="h-12 shrink-0 rounded-md bg-primary px-6 font-medium text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60">{pending ? "…" : copy.buttonText}</button>
        </form>
        <p className="mt-3 text-xs leading-5 text-muted-foreground">{copy.privacyText}</p>
        <p aria-live="polite" className="mt-2 min-h-5 text-sm text-muted-foreground">{message}</p>
      </div>
    </section>
  );
}
