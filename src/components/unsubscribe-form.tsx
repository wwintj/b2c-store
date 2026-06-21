"use client";

import { useState, useTransition } from "react";
import { unsubscribeEmailSubscriber } from "@/lib/email-subscription-actions";

export function UnsubscribeForm({ token, labels }: { token: string; labels: { title: string; description: string; button: string; success: string; error: string } }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState(token ? "" : labels.error);
  return <div className="mx-auto max-w-xl rounded-2xl border bg-card p-6 text-center shadow-sm sm:p-10"><h1 className="text-3xl font-semibold">{labels.title}</h1><p className="mt-3 text-muted-foreground">{labels.description}</p><button type="button" disabled={pending || !token} className="mt-6 h-11 rounded-md bg-primary px-6 font-medium text-primary-foreground disabled:opacity-50" onClick={() => startTransition(async () => { try { const data = new FormData(); data.set("token", token); const result = await unsubscribeEmailSubscriber(data); setMessage(result.ok ? labels.success : labels.error); } catch { setMessage(labels.error); } })}>{pending ? "…" : labels.button}</button><p aria-live="polite" className="mt-4 min-h-6 text-sm">{message}</p></div>;
}
