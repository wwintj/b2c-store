"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { replyContactMessage } from "@/lib/contact-actions";

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function ContactMessageReplyForm({
  id,
  toEmail,
  defaultSubject,
  disabled
}: {
  id: string;
  toEmail: string;
  defaultSubject: string;
  disabled: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const emailValid = isValidEmail(toEmail);
  const cannotSend = disabled || !emailValid || pending;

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
            const result = await replyContactMessage(formData);
            setFeedback({
              type: result.ok ? "success" : "error",
              message: result.message || (result.ok ? "回覆已發送。" : "回覆發送失敗。")
            });

            if (result.ok) {
              form.reset();
              router.refresh();
            }
          } catch {
            setFeedback({ type: "error", message: "回覆發送失敗，請稍後再試。" });
          }
        });
      }}
    >
      <input type="hidden" name="id" value={id} />

      <div className="space-y-1 text-sm">
        <span className="font-medium">收件人</span>
        <p className={emailValid ? "text-muted-foreground" : "text-destructive"}>
          {toEmail || "—"}
        </p>
        {!emailValid ? (
          <p className="text-xs text-destructive">客戶郵箱無效，無法發送回覆。</p>
        ) : null}
      </div>

      <label className="block space-y-2 text-sm">
        <span className="font-medium">主題</span>
        <input
          name="subject"
          defaultValue={defaultSubject}
          disabled={disabled}
          maxLength={180}
          className="h-10 w-full rounded-md border bg-background px-3 disabled:cursor-not-allowed disabled:opacity-60"
        />
      </label>

      <label className="block space-y-2 text-sm">
        <span className="font-medium">回覆內容</span>
        <textarea
          name="body"
          rows={8}
          maxLength={10000}
          disabled={disabled}
          placeholder="請輸入要發送給客戶的郵件內容"
          className="w-full rounded-md border bg-background px-3 py-2 disabled:cursor-not-allowed disabled:opacity-60"
        />
      </label>

      <label className="block space-y-2 text-sm">
        <span className="font-medium">發送後狀態</span>
        <select
          name="nextStatus"
          defaultValue="resolved"
          disabled={disabled}
          className="h-10 w-full rounded-md border bg-background px-3 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <option value="resolved">已解決</option>
          <option value="in_progress">處理中</option>
        </select>
      </label>

      {disabled ? (
        <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          此留言已歸檔，請先恢復狀態後再回覆。
        </p>
      ) : null}

      {feedback ? (
        <p className={feedback.type === "success" ? "text-sm text-green-700" : "text-sm text-destructive"}>
          {feedback.message}
        </p>
      ) : null}

      <Button type="submit" disabled={cannotSend}>
        {pending ? "發送中..." : "發送回覆"}
      </Button>
    </form>
  );
}
