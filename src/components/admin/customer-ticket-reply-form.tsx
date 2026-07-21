"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import { replyCustomerTicket } from "@/lib/admin/customer-ticket-actions";

type ToastState = { id: number; type: "success" | "error"; message: string } | null;

export function CustomerTicketReplyForm({ id, replyDisabled, returnTo }: { id: string; replyDisabled: boolean; returnTo: string }) {
  const router = useRouter();
  const [toast, setToast] = useState<ToastState>(null);
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="space-y-4 rounded-xl border bg-card p-5 shadow-sm"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const formData = new FormData(form);
        startTransition(async () => {
          try {
            const result = await replyCustomerTicket(null, formData);
            if (!result.ok) {
              setToast({ id: Date.now(), type: "error", message: result.message });
              return;
            }
            setToast({ id: Date.now(), type: "success", message: result.warning ? `${result.message} ${result.warning}` : result.message });
            form.reset();
            router.refresh();
          } catch {
            setToast({ id: Date.now(), type: "error", message: "站内回复发送失败，请稍后重试。" });
          }
        });
      }}
    >
      {toast ? <AdminToast key={toast.id} type={toast.type} message={toast.message} /> : null}
      <input type="hidden" name="ticketId" value={id} /><input type="hidden" name="returnTo" value={returnTo} />
      <div><h2 className="text-base font-semibold">回复客户</h2><p className="mt-1 text-sm text-muted-foreground">回复会先保存到客户账户消息中心，再尝试发送邮件通知。邮件失败不会丢失站内回复。</p></div>
      <label className="block space-y-2 text-sm"><span className="font-medium">回复内容</span><textarea name="body" rows={6} maxLength={10000} required disabled={replyDisabled} placeholder="请输入给客户的回复" className="w-full rounded-md border bg-background px-3 py-2 disabled:opacity-60" /></label>
      <label className="block space-y-2 text-sm"><span className="font-medium">发送后状态</span><select name="nextStatus" defaultValue="in_progress" disabled={replyDisabled} className="h-10 w-full rounded-md border bg-background px-3 disabled:opacity-60"><option value="in_progress">处理中</option><option value="resolved">已解决</option></select></label>
      {replyDisabled ? <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">该工单已关闭或标记为垃圾信息，请先恢复为可处理状态后再回复。</p> : null}
      <Button className="w-full" type="submit" disabled={pending || replyDisabled}>{pending ? "发送中..." : "发送站内回复"}</Button>
    </form>
  );
}
