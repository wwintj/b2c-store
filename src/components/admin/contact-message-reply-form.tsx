"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import { replyContactMessage } from "@/lib/contact-actions";

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

type ToastState = { id: number; type: "success" | "error"; message: string } | null;

export function ContactMessageReplyForm({
  id,
  toEmail,
  defaultSubject,
  disabled,
  emailConfigured,
  returnTo
}: {
  id: string;
  toEmail: string;
  defaultSubject: string;
  disabled: boolean;
  emailConfigured: boolean;
  returnTo: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [toast, setToast] = useState<ToastState>(null);
  const emailValid = isValidEmail(toEmail);
  const cannotSend = disabled || pending || !emailConfigured || !emailValid;

  function showToast(type: "success" | "error", message: string) {
    setToast({ id: Date.now(), type, message });
  }

  return (
    <form
      className="space-y-4 rounded-xl border bg-card p-5 shadow-sm"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const formData = new FormData(form);
        startTransition(async () => {
          try {
            const result = await replyContactMessage(formData);
            if (!result.ok) {
              showToast("error", result.message || "回复邮件发送失败，请稍后重试。");
              return;
            }
            showToast("success", result.message || "回复已通过邮件发送并保存。");
            form.reset();
            router.refresh();
          } catch {
            showToast("error", "回复邮件发送失败，请稍后重试。");
          }
        });
      }}
    >
      {toast ? <AdminToast key={toast.id} type={toast.type} message={toast.message} /> : null}
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="returnTo" value={returnTo} />

      <div>
        <h2 className="text-base font-semibold">回复访客</h2>
        <p className="mt-1 text-sm text-muted-foreground">邮件真实发送成功后，系统才会保存回复并更新询盘状态。</p>
      </div>

      <div className="space-y-1 text-sm">
        <span className="font-medium">收件人</span>
        <p className={emailValid ? "break-all text-muted-foreground" : "break-all text-destructive"}>{toEmail || "—"}</p>
      </div>

      <label className="block space-y-2 text-sm">
        <span className="font-medium">主题</span>
        <input name="subject" defaultValue={defaultSubject} disabled={disabled} maxLength={180} required className="h-10 w-full rounded-md border bg-background px-3 disabled:cursor-not-allowed disabled:opacity-60" />
      </label>

      <label className="block space-y-2 text-sm">
        <span className="font-medium">回复内容</span>
        <textarea name="body" rows={8} maxLength={10000} disabled={disabled} required placeholder="请输入要发送给访客的邮件内容" className="w-full rounded-md border bg-background px-3 py-2 disabled:cursor-not-allowed disabled:opacity-60" />
      </label>

      <label className="block space-y-2 text-sm">
        <span className="font-medium">发送后状态</span>
        <select name="nextStatus" defaultValue="resolved" disabled={disabled} className="h-10 w-full rounded-md border bg-background px-3 disabled:cursor-not-allowed disabled:opacity-60">
          <option value="resolved">已处理</option>
          <option value="in_progress">跟进中</option>
        </select>
      </label>

      {!emailConfigured ? <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">当前无法回复访客：请先在通知设置中配置 SMTP 或 Gmail。</p> : null}
      {!emailValid ? <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">访客邮箱无效，无法发送回复。请通过电话、WhatsApp 或其他方式联系，并在跟进记录中记录结果。</p> : null}
      {disabled ? <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">该询盘已关闭，请先恢复状态后再回复。</p> : null}

      <Button type="submit" disabled={cannotSend} className="w-full">
        {pending ? "发送中..." : "发送邮件并记录回复"}
      </Button>
    </form>
  );
}
