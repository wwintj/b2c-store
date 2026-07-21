"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import {
  contactCategoryLabels,
  contactPriorityLabels,
  contactStatusLabels,
  type ContactMessageCategory,
  type ContactMessagePriority,
  type ContactMessageStatus
} from "@/lib/contact";
import { updateContactMessage } from "@/lib/contact-actions";

type ToastState = { id: number; type: "success" | "error"; message: string } | null;

export function ContactMessageEditor({
  id,
  status,
  category,
  priority,
  adminNote,
  returnTo
}: {
  id: string;
  status: ContactMessageStatus;
  category: ContactMessageCategory;
  priority: ContactMessagePriority;
  adminNote: string;
  returnTo: string;
}) {
  const router = useRouter();
  const [toast, setToast] = useState<ToastState>(null);
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="space-y-4 rounded-xl border bg-card p-5 shadow-sm"
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(async () => {
          try {
            const result = await updateContactMessage(formData);
            if (!result.ok) {
              setToast({ id: Date.now(), type: "error", message: "询盘处理信息保存失败，请稍后重试。" });
              return;
            }
            setToast({ id: Date.now(), type: "success", message: "询盘处理信息已保存。" });
            router.refresh();
          } catch {
            setToast({ id: Date.now(), type: "error", message: "询盘处理信息保存失败，请稍后重试。" });
          }
        });
      }}
    >
      {toast ? <AdminToast key={toast.id} type={toast.type} message={toast.message} /> : null}
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <h2 className="text-base font-semibold">处理设置</h2>

      <label className="block space-y-2 text-sm"><span className="font-medium">状态</span><select name="status" defaultValue={status} className="h-10 w-full rounded-md border bg-background px-3">{Object.entries(contactStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label className="block space-y-2 text-sm"><span className="font-medium">分类</span><select name="category" defaultValue={category} className="h-10 w-full rounded-md border bg-background px-3">{Object.entries(contactCategoryLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label className="block space-y-2 text-sm"><span className="font-medium">优先级</span><select name="priority" defaultValue={priority} className="h-10 w-full rounded-md border bg-background px-3">{Object.entries(contactPriorityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label className="block space-y-2 text-sm">
        <span className="font-medium">内部备注</span>
        <span className="block text-xs text-muted-foreground">记录长期背景信息；具体沟通过程建议写入跟进记录。</span>
        <textarea name="adminNote" defaultValue={adminNote} rows={7} maxLength={10000} placeholder="例如：已电话联系，等待访客确认预算。" className="w-full rounded-md border bg-background px-3 py-2" />
      </label>
      <Button type="submit" disabled={pending} className="w-full">{pending ? "保存中..." : "保存处理设置"}</Button>
    </form>
  );
}
