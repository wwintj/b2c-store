"use client";

import Link from "next/link";
import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { bulkUpdateContactMessages, deleteContactMessage } from "@/lib/contact-actions";
import {
  contactCategoryLabels,
  contactMessagePhone,
  contactPriorityLabels,
  contactStatusLabels,
  normalizeContactCategory,
  normalizeContactPriority
} from "@/lib/contact";

type ContactTableMessage = {
  id: string;
  userId: string | null;
  name: string;
  companyName: string | null;
  email: string;
  phone: string | null;
  phoneCountryCode: string | null;
  phoneCountryName: string | null;
  phoneNumber: string | null;
  subject: string | null;
  message: string;
  status: string;
  category: string | null;
  priority: string | null;
  createdAt: Date;
  replies: { id: string }[];
};

function formatDateTime(value: Date) {
  const parts = new Intl.DateTimeFormat("zh-TW", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).formatToParts(value);

  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}:${get("second")}`;
}

export function ContactMessagesTable({
  messages
}: {
  messages: ContactTableMessage[];
}) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [actionStatus, setActionStatus] = useState<"idle" | "error">("idle");
  const [pending, startTransition] = useTransition();
  const allSelected = useMemo(
    () => messages.length > 0 && selectedIds.length === messages.length,
    [messages.length, selectedIds.length]
  );

  function toggleSelection(id: string) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );
  }

  function toggleSelectAll() {
    setSelectedIds(allSelected ? [] : messages.map((message) => message.id));
  }

  function runBulkAction(action: "read" | "in_progress" | "resolved" | "archived" | "delete") {
    setActionStatus("idle");

    if (!selectedIds.length) {
      setActionStatus("error");
      return;
    }

    if (action === "delete" && !window.confirm(`確定刪除已選的 ${selectedIds.length} 條留言嗎？`)) {
      return;
    }

    startTransition(async () => {
      const formData = new FormData();
      formData.append("action", action);
      selectedIds.forEach((id) => {
        formData.append("ids", id);
      });

      try {
        const result = await bulkUpdateContactMessages(formData);
        if (!result.ok) {
          setActionStatus("error");
          return;
        }

        setSelectedIds([]);
        router.refresh();
      } catch {
        setActionStatus("error");
      }
    });
  }

  function runSingleDelete(id: string) {
    if (!window.confirm("確定刪除這條留言嗎？")) {
      return;
    }

    startTransition(async () => {
      const formData = new FormData();
      formData.append("id", id);

      try {
        const result = await deleteContactMessage(formData);
        if (!result.ok) {
          setActionStatus("error");
          return;
        }

        setSelectedIds((current) => current.filter((item) => item !== id));
        router.refresh();
      } catch {
        setActionStatus("error");
      }
    });
  }

  if (messages.length === 0) {
    return <p className="rounded-md border p-5 text-sm text-muted-foreground">暫無符合條件的留言。</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-md border bg-card p-4 md:flex-row md:items-center md:justify-between">
        <div className="text-sm text-muted-foreground">
          已選擇 {selectedIds.length} 條
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => runBulkAction("read")}>
            批量標記已讀
          </Button>
          <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => runBulkAction("in_progress")}>
            批量標記處理中
          </Button>
          <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => runBulkAction("resolved")}>
            批量標記已處理
          </Button>
          <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => runBulkAction("archived")}>
            批量標記已歸檔
          </Button>
          <Button type="button" size="sm" variant="destructive" disabled={pending} onClick={() => runBulkAction("delete")}>
            批量刪除
          </Button>
        </div>
      </div>

      {actionStatus === "error" ? (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          操作失敗，請稍後再試，或先確認是否已選擇留言。
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-md border">
        <table className="w-full min-w-[1320px] text-left text-sm">
          <thead className="bg-muted/40">
            <tr>
              <th className="px-3 py-2 font-medium">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleSelectAll}
                  aria-label="全選留言"
                  className="h-4 w-4"
                />
              </th>
              <th className="px-3 py-2 font-medium">提交時間</th>
              <th className="px-3 py-2 font-medium">姓名 / 公司</th>
              <th className="px-3 py-2 font-medium">郵箱</th>
              <th className="px-3 py-2 font-medium">電話</th>
              <th className="px-3 py-2 font-medium">主題</th>
              <th className="px-3 py-2 font-medium">來源</th>
              <th className="px-3 py-2 font-medium">分類</th>
              <th className="px-3 py-2 font-medium">優先級</th>
              <th className="px-3 py-2 font-medium">狀態</th>
              <th className="px-3 py-2 font-medium">內容摘要</th>
              <th className="px-3 py-2 font-medium">操作</th>
            </tr>
          </thead>
          <tbody>
            {messages.map((message) => (
              <tr key={message.id} className={message.status === "new" || message.replies.length ? "border-t bg-amber-50/50 align-top" : "border-t align-top"}>
                <td className="px-3 py-3">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(message.id)}
                    onChange={() => toggleSelection(message.id)}
                    aria-label={`選擇留言 ${message.name}`}
                    className="h-4 w-4"
                  />
                </td>
                <td className="px-3 py-3 text-muted-foreground">{formatDateTime(message.createdAt)}</td>
                <td className="px-3 py-3">
                  <p className="font-medium">{message.name}</p>
                  {message.companyName ? (
                    <p className="text-xs text-muted-foreground">{message.companyName}</p>
                  ) : null}
                </td>
                <td className="px-3 py-3">{message.email}</td>
                <td className="px-3 py-3">{contactMessagePhone(message) || "—"}</td>
                <td className="px-3 py-3">{message.subject || "—"}</td>
                <td className="px-3 py-3">
                  <div className="flex items-center gap-2 whitespace-nowrap">
                    <span className={message.userId ? "rounded-full bg-blue-100 px-2 py-1 text-xs font-medium text-blue-700" : "rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700"}>
                      {message.userId ? "客戶工單" : "訪客留言"}
                    </span>
                    {message.status === "new" || message.replies.length ? (
                      <span className="rounded-full bg-red-600 px-2 py-1 text-xs font-medium text-white">未讀</span>
                    ) : null}
                  </div>
                </td>
                <td className="px-3 py-3">
                  {contactCategoryLabels[normalizeContactCategory(message.category)]}
                </td>
                <td className="px-3 py-3">
                  {contactPriorityLabels[normalizeContactPriority(message.priority)]}
                </td>
                <td className="px-3 py-3">
                  {contactStatusLabels[message.status as keyof typeof contactStatusLabels] || message.status}
                </td>
                <td className="max-w-xs px-3 py-3 text-muted-foreground">
                  <p className="line-clamp-2">{message.message}</p>
                </td>
                <td className="px-3 py-3">
                  <div className="flex gap-2">
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/admin/customers/tickets/${message.id}`}>查看詳情</Link>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => runSingleDelete(message.id)}
                      aria-label="刪除此留言"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
