"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import {
  updateCustomerTicketAdminNote,
  updateCustomerTicketFields
} from "@/lib/admin/customer-ticket-actions";
import { contactCategoryLabels, contactPriorityLabels } from "@/lib/contact";

type ToastState = { id: number; type: "success" | "error"; message: string } | null;

const statusLabels = {
  new: "新工单",
  read: "已读",
  in_progress: "处理中",
  resolved: "已解决",
  archived: "已关闭",
  spam: "垃圾信息"
};

export function CustomerTicketEditor({
  id,
  status,
  category,
  priority,
  adminNote,
  returnTo
}: {
  id: string;
  status: string;
  category: string;
  priority: string;
  adminNote: string;
  returnTo: string;
}) {
  const router = useRouter();
  const [toast, setToast] = useState<ToastState>(null);
  const [pending, startTransition] = useTransition();

  function submit(action: typeof updateCustomerTicketFields | typeof updateCustomerTicketAdminNote, formData: FormData) {
    startTransition(async () => {
      try {
        const result = await action(null, formData);
        setToast({ id: Date.now(), type: result.ok ? "success" : "error", message: result.message });
        if (result.ok) router.refresh();
      } catch {
        setToast({ id: Date.now(), type: "error", message: "保存失败，请稍后重试。" });
      }
    });
  }

  return (
    <div className="space-y-5">
      {toast ? <AdminToast key={toast.id} type={toast.type} message={toast.message} /> : null}
      <form className="space-y-4 rounded-xl border bg-card p-5 shadow-sm" onSubmit={(event) => { event.preventDefault(); submit(updateCustomerTicketFields, new FormData(event.currentTarget)); }}>
        <input type="hidden" name="ticketId" value={id} /><input type="hidden" name="returnTo" value={returnTo} />
        <h2 className="text-base font-semibold">处理设置</h2>
        <label className="block space-y-2 text-sm"><span className="font-medium">状态</span><select name="status" defaultValue={status} className="h-10 w-full rounded-md border bg-background px-3">{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label className="block space-y-2 text-sm"><span className="font-medium">分类</span><select name="category" defaultValue={category} className="h-10 w-full rounded-md border bg-background px-3">{Object.entries(contactCategoryLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label className="block space-y-2 text-sm"><span className="font-medium">优先级</span><select name="priority" defaultValue={priority} className="h-10 w-full rounded-md border bg-background px-3">{Object.entries(contactPriorityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <Button className="w-full" type="submit" disabled={pending}>{pending ? "保存中..." : "保存处理设置"}</Button>
      </form>

      <form className="space-y-4 rounded-xl border bg-card p-5 shadow-sm" onSubmit={(event) => { event.preventDefault(); submit(updateCustomerTicketAdminNote, new FormData(event.currentTarget)); }}>
        <input type="hidden" name="ticketId" value={id} /><input type="hidden" name="returnTo" value={returnTo} />
        <div><h2 className="text-base font-semibold">内部备注</h2><p className="mt-1 text-xs text-muted-foreground">仅管理员可见，不会展示给客户。</p></div>
        <textarea name="adminNote" defaultValue={adminNote} rows={7} maxLength={10000} placeholder="记录处理背景、承诺或后续事项" className="w-full rounded-md border bg-background px-3 py-2 text-sm" />
        <Button className="w-full" type="submit" variant="outline" disabled={pending}>{pending ? "保存中..." : "保存内部备注"}</Button>
      </form>
    </div>
  );
}
