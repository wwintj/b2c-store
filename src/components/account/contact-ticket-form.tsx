"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { AccountActionToast } from "@/components/account/account-action-toast";
import { Button } from "@/components/ui/button";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { createContactTicket } from "@/lib/contact-actions";
import { contactMessageCategories, type ContactMessageCategory } from "@/lib/contact";

export function ContactTicketForm({
  locale,
  labels
}: {
  locale: Locale;
  labels: {
    subject: string;
    category: string;
    message: string;
    submitTicket: string;
    submitting: string;
    ticketCreated: string;
    createFailed: string;
    closeToast: string;
    categories: Record<ContactMessageCategory, string>;
  };
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        setFeedback(null);
        const form = event.currentTarget;
        const formData = new FormData(form);

        startTransition(async () => {
          try {
            const result = await createContactTicket(formData);

            if (result.ok && result.id) {
              setFeedback({ type: "success", message: labels.ticketCreated });
              router.push(`${localePathFor(`/account/messages/${result.id}`, locale)}?notice=created`);
              router.refresh();
              return;
            }

            setFeedback({ type: "error", message: labels.createFailed });
          } catch {
            setFeedback({ type: "error", message: labels.createFailed });
          }
        });
      }}
    >
      <label className="block space-y-2 text-sm">
        <span className="font-medium">{labels.subject}</span>
        <input
          name="subject"
          maxLength={180}
          required
          className="h-11 w-full rounded-md border bg-background px-3"
        />
      </label>

      <label className="block space-y-2 text-sm">
        <span className="font-medium">{labels.category}</span>
        <select name="category" className="h-11 w-full rounded-md border bg-background px-3">
          {contactMessageCategories.map((category) => (
            <option key={category} value={category}>
              {labels.categories[category]}
            </option>
          ))}
        </select>
      </label>

      <label className="block space-y-2 text-sm">
        <span className="font-medium">{labels.message}</span>
        <textarea
          name="message"
          rows={8}
          maxLength={10000}
          required
          className="w-full rounded-md border bg-background px-3 py-2"
        />
      </label>

      {feedback ? <AccountActionToast type={feedback.type} message={feedback.message} closeLabel={labels.closeToast} /> : null}

      <Button type="submit" disabled={pending}>
        {pending ? labels.submitting : labels.submitTicket}
      </Button>
    </form>
  );
}
