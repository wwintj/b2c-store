"use client";

import { usePathname } from "next/navigation";
import { useState, useTransition } from "react";
import { useSiteToast } from "@/components/site-toast";
import { subscribeToEmailList } from "@/lib/email-subscription-actions";

type Copy = {
  title: string;
  description: string;
  placeholder: string;
  buttonText: string;
  privacyText: string;
  successMessage: string;
  duplicateMessage: string;
  errorMessage: string;
  invalidEmailMessage: string;
};
type Variant = "home" | "footerBanner" | "footerCompact" | "footerColumn" | "blogPost";
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function EmailSubscriptionForm({ locale, source, sourcePath, sourcePostId, copy, variant = "home" }: { locale: string; source: string; sourcePath: string; sourcePostId?: string; copy: Copy; variant?: Variant }) {
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const { showToast } = useSiteToast();
  const isBanner = variant === "footerBanner";
  const isCompact = variant === "footerCompact";
  const isColumn = variant === "footerColumn";
  const isSmall = isCompact || isColumn;

  const subscriptionForm = (
    <form noValidate className={`flex flex-col gap-3 ${isSmall ? "mt-3" : "mt-5 sm:flex-row"}`} onSubmit={(event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const data = new FormData(form);
      const email = String(data.get("email") ?? "").trim().toLowerCase();
      if (!emailPattern.test(email)) {
        setMessage(copy.invalidEmailMessage);
        showToast({ type: "error", title: copy.invalidEmailMessage });
        return;
      }
      data.set("email", email);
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
      <input name="email" type="email" maxLength={320} autoComplete="email" placeholder={copy.placeholder} aria-label={copy.placeholder} className={`min-w-0 rounded-md border bg-background px-4 text-base leading-normal outline-none ring-offset-background focus:ring-2 focus:ring-primary ${isSmall ? "h-11 min-h-11 w-full" : "h-12 min-h-12 flex-1"}`} />
      <button type="submit" disabled={pending} className={`shrink-0 rounded-md bg-primary font-medium leading-normal text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60 ${isSmall ? "h-11 min-h-11 w-full px-4" : "h-12 min-h-12 px-6"}`}>{pending ? "…" : copy.buttonText}</button>
    </form>
  );

  if (isBanner) {
    return <section className="grid min-w-0 gap-6 py-8 md:grid-cols-[minmax(0,0.9fr)_minmax(320px,1.1fr)] md:items-center md:gap-10">
      <div className="min-w-0"><h2 className="break-words text-2xl font-semibold tracking-tight sm:text-3xl">{copy.title}</h2>{copy.description ? <p className="mt-2 max-w-xl break-words text-sm leading-6 text-muted-foreground">{copy.description}</p> : null}</div>
      <div className="min-w-0">{subscriptionForm}{copy.privacyText ? <p className="mt-3 text-xs leading-5 text-muted-foreground">{copy.privacyText}</p> : null}<p aria-live="polite" className="mt-1 min-h-5 text-sm text-muted-foreground">{message}</p></div>
    </section>;
  }

  if (isCompact) {
    return <section className="mt-5 min-w-0 border-t pt-5"><h3 className="break-words text-base font-semibold">{copy.title}</h3>{copy.description ? <p className="mt-1 break-words text-xs leading-5 text-muted-foreground">{copy.description}</p> : null}{subscriptionForm}{copy.privacyText ? <p className="mt-2 text-xs leading-5 text-muted-foreground">{copy.privacyText}</p> : null}<p aria-live="polite" className="mt-1 min-h-5 text-xs text-muted-foreground">{message}</p></section>;
  }

  if (isColumn) {
    return <section className="min-w-0"><h3 className="break-words text-base font-semibold">{copy.title}</h3>{copy.description ? <p className="mt-2 break-words text-xs leading-5 text-muted-foreground">{copy.description}</p> : null}{subscriptionForm}{copy.privacyText ? <p className="mt-2 text-xs leading-5 text-muted-foreground">{copy.privacyText}</p> : null}<p aria-live="polite" className="mt-1 min-h-5 text-xs text-muted-foreground">{message}</p></section>;
  }

  return <section className={`rounded-2xl border p-6 sm:p-8 ${variant === "blogPost" ? "bg-muted/25" : "border-primary/10 bg-gradient-to-br from-primary/[0.06] via-background to-muted/30"}`}><div className="mx-auto max-w-3xl text-center"><h2 className="break-words text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{copy.title}</h2>{copy.description ? <p className="mt-3 break-words text-sm leading-7 text-muted-foreground sm:text-base">{copy.description}</p> : null}{subscriptionForm}{copy.privacyText ? <p className="mt-3 text-xs leading-5 text-muted-foreground">{copy.privacyText}</p> : null}<p aria-live="polite" className="mt-2 min-h-5 text-sm text-muted-foreground">{message}</p></div></section>;
}
