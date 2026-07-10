"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  contactCategoryLabels,
  contactPriorityLabels,
  contactStatusLabels,
  type ContactMessageCategory,
  type ContactMessagePriority,
  type ContactMessageStatus
} from "@/lib/contact";
import { deleteContactMessage, updateContactMessage } from "@/lib/contact-actions";

export function ContactMessageEditor({
  id,
  status,
  category,
  priority,
  adminNote
}: {
  id: string;
  status: ContactMessageStatus;
  category: ContactMessageCategory;
  priority: ContactMessagePriority;
  adminNote: string;
}) {
  const router = useRouter();
  const [saveStatus, setSaveStatus] = useState<"idle" | "saved" | "error">("idle");
  const [pending, startTransition] = useTransition();

  function handleDelete() {
    if (!window.confirm("確定刪除這條留言嗎？")) {
      return;
    }

    startTransition(async () => {
      const formData = new FormData();
      formData.append("id", id);

      try {
        const result = await deleteContactMessage(formData);
        if (!result.ok) {
          setSaveStatus("error");
          return;
        }

        router.push("/admin/contact/messages");
        router.refresh();
      } catch {
        setSaveStatus("error");
      }
    });
  }

  return (
    <form
      className="space-y-4 rounded-md border bg-card p-4"
      onSubmit={(event) => {
        event.preventDefault();
        setSaveStatus("idle");

        const formData = new FormData(event.currentTarget);
        startTransition(async () => {
          try {
            const result = await updateContactMessage(formData);
            setSaveStatus(result.ok ? "saved" : "error");
          } catch {
            setSaveStatus("error");
          }
        });
      }}
    >
      <input type="hidden" name="id" value={id} />

      <label className="block space-y-2 text-sm">
        <span className="font-medium">留言狀態</span>
        <select
          name="status"
          defaultValue={status}
          className="h-10 w-full rounded-md border bg-background px-3"
        >
          {Object.entries(contactStatusLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>

      <label className="block space-y-2 text-sm">
        <span className="font-medium">留言分類</span>
        <select
          name="category"
          defaultValue={category}
          className="h-10 w-full rounded-md border bg-background px-3"
        >
          {Object.entries(contactCategoryLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>

      <label className="block space-y-2 text-sm">
        <span className="font-medium">優先級</span>
        <select
          name="priority"
          defaultValue={priority}
          className="h-10 w-full rounded-md border bg-background px-3"
        >
          {Object.entries(contactPriorityLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>

      <label className="block space-y-2 text-sm">
        <span className="font-medium">内部备注</span>
        <span className="block text-xs text-muted-foreground">
          适合记录长期背景信息，例如客户偏好、预算、沟通注意事项。具体沟通过程建议记录在“跟进记录”中。
        </span>
        <textarea
          name="adminNote"
          defaultValue={adminNote}
          rows={8}
          placeholder="例如：已電話回覆、待客服跟進、已轉交業務處理"
          className="w-full rounded-md border bg-background px-3 py-2"
        />
      </label>

      {saveStatus === "saved" ? (
        <p className="text-sm text-muted-foreground">留言處理資訊已更新。</p>
      ) : null}
      {saveStatus === "error" ? (
        <p className="text-sm text-destructive">更新失敗，請稍後再試。</p>
      ) : null}

      <Button type="submit" disabled={pending}>
        儲存留言處理結果
      </Button>

      <Button type="button" variant="destructive" disabled={pending} onClick={handleDelete}>
        <Trash2 className="mr-2 h-4 w-4" />
        刪除此留言
      </Button>
    </form>
  );
}
