"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { AccountActionToast } from "@/components/account/account-action-toast";
import { Button } from "@/components/ui/button";
import { replyCustomerContactMessage } from "@/lib/contact-actions";

export function ContactMessageThreadReplyForm({
  id,
  disabled,
  labels
}: {
  id: string;
  disabled: boolean;
  labels: {
    writeReply: string;
    sendReply: string;
    submitting: string;
    replySent: string;
    replyFailed: string;
    archivedNotice: string;
    closeToast: string;
  };
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  return (
    <form
      className="space-y-4 rounded-md border bg-card p-4"
      onSubmit={(event) => {
        event.preventDefault();
        setFeedback(null);
        const form = event.currentTarget;
        const formData = new FormData(form);

        startTransition(async () => {
          try {
            const result = await replyCustomerContactMessage(formData);
            setFeedback({
              type: result.ok ? "success" : "error",
              message: result.ok ? labels.replySent : labels.replyFailed
            });

            if (result.ok) {
              form.reset();
              router.refresh();
            }
          } catch {
            setFeedback({ type: "error", message: labels.replyFailed });
          }
        });
      }}
    >
      <input type="hidden" name="id" value={id} />

      <label className="block space-y-2 text-sm">
        <span className="font-medium">{labels.writeReply}</span>
        <textarea
          name="body"
          rows={5}
          maxLength={10000}
          required
          disabled={disabled}
          className="w-full rounded-md border bg-background px-3 py-2 disabled:cursor-not-allowed disabled:opacity-60"
        />
      </label>

      {disabled ? (
        <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          {labels.archivedNotice}
        </p>
      ) : null}

      {feedback ? <AccountActionToast type={feedback.type} message={feedback.message} closeLabel={labels.closeToast} /> : null}

      <Button type="submit" disabled={disabled || pending}>
        {pending ? labels.submitting : labels.sendReply}
      </Button>
    </form>
  );
}
