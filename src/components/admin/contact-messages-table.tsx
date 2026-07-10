"use client";

import Link from "next/link";
import { Copy, ExternalLink, Mail, MessageCircle, Phone, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import { bulkUpdateContactMessages, deleteContactMessage, updateContactMessageLeadFields } from "@/lib/contact-actions";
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
  adminNote: string | null;
  handledAt: Date | null;
  createdAt: Date;
  replies: { id: string }[];
};

type ToastState = {
  id: number;
  type: "success" | "error";
  message: string;
} | null;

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

function displayValue(value: string | null | undefined) {
  return value?.trim() || "—";
}

function normalizeWhatsAppPhone(value: string) {
  const digits = value.replace(/[^\d]/g, "");
  return digits.length >= 7 && digits.length <= 15 ? digits : "";
}

function statusBadgeClass(status: string) {
  if (status === "new") return "bg-red-100 text-red-700";
  if (status === "in_progress") return "bg-amber-100 text-amber-700";
  if (status === "resolved") return "bg-emerald-100 text-emerald-700";
  if (status === "archived") return "bg-slate-100 text-slate-600";
  if (status === "spam") return "bg-zinc-200 text-zinc-700";
  return "bg-blue-100 text-blue-700";
}

function priorityBadgeClass(priority: string | null) {
  if (priority === "high" || priority === "urgent") return "bg-orange-100 text-orange-700";
  if (priority === "low") return "bg-slate-100 text-slate-600";
  return "bg-blue-100 text-blue-700";
}

function buildFullMessage(message: ContactTableMessage) {
  const phone = contactMessagePhone(message);
  return [
    `姓名：${displayValue(message.name)}`,
    `邮箱：${displayValue(message.email)}`,
    `电话：${displayValue(phone)}`,
    `公司：${displayValue(message.companyName)}`,
    `主题：${displayValue(message.subject)}`,
    `提交时间：${formatDateTime(message.createdAt)}`,
    "",
    "留言：",
    message.message
  ].join("\n");
}

export function ContactMessagesTable({
  messages
}: {
  messages: ContactTableMessage[];
}) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [toast, setToast] = useState<ToastState>(null);
  const [detailsMessage, setDetailsMessage] = useState<ContactTableMessage | null>(null);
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

  function runBulkAction(action: "read" | "in_progress" | "resolved" | "archived" | "spam" | "delete") {
    if (!selectedIds.length) {
      showToast("error", "請先選擇至少一條留言。");
      return;
    }

    if (
      action === "delete" &&
      !window.confirm(`確認刪除選中的 ${selectedIds.length} 條留言？\n刪除後不可恢復。`)
    ) {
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
          showToast("error", result.message || "操作失敗，請稍後再試。");
          return;
        }

        setSelectedIds([]);
        showToast("success", action === "delete" ? "已刪除選中的留言。" : "批量操作已完成。");
        router.refresh();
      } catch {
        showToast("error", "操作失敗，請稍後再試。");
      }
    });
  }

  function runSingleDelete(id: string) {
    if (!window.confirm("確認刪除這條留言？\n刪除後不可恢復。")) {
      return;
    }

    startTransition(async () => {
      const formData = new FormData();
      formData.append("id", id);

      try {
        const result = await deleteContactMessage(formData);
        if (!result.ok) {
          showToast("error", "刪除失敗，請稍後再試。");
          return;
        }

        setSelectedIds((current) => current.filter((item) => item !== id));
        showToast("success", "留言已刪除。");
        router.refresh();
      } catch {
        showToast("error", "刪除失敗，請稍後再試。");
      }
    });
  }

  function showToast(type: "success" | "error", message: string) {
    setToast({
      id: Date.now(),
      type,
      message
    });
  }

  async function copyText(text: string, successMessage: string) {
    try {
      if (!navigator.clipboard) {
        throw new Error("Clipboard unavailable");
      }
      await navigator.clipboard.writeText(text);
      showToast("success", successMessage);
    } catch {
      showToast("error", "複製失敗，請手動選取內容後複製。");
    }
  }

  function quickUpdate(id: string, update: { status?: string; priority?: string }) {
    startTransition(async () => {
      const formData = new FormData();
      formData.append("id", id);
      if (update.status) formData.append("status", update.status);
      if (update.priority) formData.append("priority", update.priority);

      try {
        const result = await updateContactMessageLeadFields(formData);
        if (!result.ok) {
          showToast("error", result.message || "更新失败，请稍后再试。");
          return;
        }
        showToast("success", result.message || "询盘已更新。");
        router.refresh();
      } catch {
        showToast("error", "更新失败，请稍后再试。");
      }
    });
  }

  if (messages.length === 0) {
    return <p className="rounded-md border p-5 text-sm text-muted-foreground">暫無聯絡留言，或沒有找到符合條件的留言。</p>;
  }

  return (
    <div className="space-y-4">
      {toast ? <AdminToast key={toast.id} type={toast.type} message={toast.message} /> : null}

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
            批量標記已回复
          </Button>
          <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => runBulkAction("archived")}>
            批量標記已关闭
          </Button>
          <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => runBulkAction("spam")}>
            批量標記垃圾
          </Button>
          <Button type="button" size="sm" variant="destructive" disabled={pending} onClick={() => runBulkAction("delete")}>
            批量刪除
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-md border">
        <table className="w-full min-w-[1280px] text-left text-sm">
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
              <th className="px-3 py-2 font-medium">客戶</th>
              <th className="px-3 py-2 font-medium">聯絡方式</th>
              <th className="px-3 py-2 font-medium">主題</th>
              <th className="px-3 py-2 font-medium">來源</th>
              <th className="px-3 py-2 font-medium">分類</th>
              <th className="px-3 py-2 font-medium">優先級</th>
              <th className="px-3 py-2 font-medium">狀態</th>
              <th className="px-3 py-2 font-medium">內容摘要</th>
              <th className="px-3 py-2 font-medium">快速联系</th>
              <th className="px-3 py-2 font-medium">管理</th>
            </tr>
          </thead>
          <tbody>
            {messages.map((message) => {
              const phone = contactMessagePhone(message);
              const whatsappPhone = phone ? normalizeWhatsAppPhone(phone) : "";
              const fullMessage = buildFullMessage(message);

              return (
                <tr
                  key={message.id}
                  className={
                    message.status === "new" || message.priority === "high" || message.replies.length
                      ? "border-t bg-amber-50/50 align-top"
                      : message.status === "spam" || message.status === "archived"
                        ? "border-t bg-muted/30 align-top opacity-80"
                        : "border-t align-top"
                  }
                >
                  <td className="px-3 py-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(message.id)}
                      onChange={() => toggleSelection(message.id)}
                      aria-label={`選擇留言 ${message.name}`}
                      className="h-4 w-4"
                    />
                  </td>
                  <td className="px-3 py-3">
                    <p className="font-medium">{message.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">公司：{displayValue(message.companyName)}</p>
                    <p className="mt-1 whitespace-nowrap text-xs text-muted-foreground">
                      {formatDateTime(message.createdAt)}
                    </p>
                  </td>
                  <td className="max-w-[260px] px-3 py-3">
                    <p className="break-all text-sm">{message.email}</p>
                    <p className="mt-1 break-all text-xs text-muted-foreground">電話：{displayValue(phone)}</p>
                  </td>
                  <td className="max-w-[180px] px-3 py-3">
                    <p className="line-clamp-2">{displayValue(message.subject)}</p>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-col gap-2 whitespace-nowrap">
                      <span className={message.userId ? "w-fit rounded-full bg-blue-100 px-2 py-1 text-xs font-medium text-blue-700" : "w-fit rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700"}>
                        {message.userId ? "客戶工單" : "訪客留言"}
                      </span>
                      {message.status === "new" || message.replies.length ? (
                        <span className="w-fit rounded-full bg-red-600 px-2 py-1 text-xs font-medium text-white">未讀</span>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    {contactCategoryLabels[normalizeContactCategory(message.category)]}
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-col gap-2 whitespace-nowrap">
                      <span className={`w-fit rounded-full px-2 py-1 text-xs font-semibold ${priorityBadgeClass(message.priority)}`}>
                        {contactPriorityLabels[normalizeContactPriority(message.priority)]}
                      </span>
                      {message.adminNote ? (
                        <span className="w-fit rounded-full bg-purple-100 px-2 py-1 text-xs font-medium text-purple-700">有内部备注</span>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <span className={`w-fit rounded-full px-2 py-1 text-xs font-semibold ${statusBadgeClass(message.status)}`}>
                      {contactStatusLabels[message.status as keyof typeof contactStatusLabels] || message.status}
                    </span>
                  </td>
                  <td className="max-w-sm px-3 py-3 text-muted-foreground">
                    <p className="line-clamp-3 whitespace-pre-wrap leading-5">{message.message}</p>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex max-w-[240px] flex-wrap gap-2">
                      <Button type="button" size="sm" variant="outline" onClick={() => copyText(message.email, "郵箱已複製。")}>
                        <Copy className="mr-1 h-3.5 w-3.5" />
                        郵箱
                      </Button>
                      {phone ? (
                        <Button type="button" size="sm" variant="outline" onClick={() => copyText(phone, "電話已複製。")}>
                          <Copy className="mr-1 h-3.5 w-3.5" />
                          電話
                        </Button>
                      ) : null}
                      <Button type="button" size="sm" variant="outline" onClick={() => copyText(fullMessage, "完整留言已複製。")}>
                        <Copy className="mr-1 h-3.5 w-3.5" />
                        留言
                      </Button>
                      <Button asChild size="sm" variant="ghost">
                        <a href={`mailto:${message.email}`}>
                          <Mail className="mr-1 h-3.5 w-3.5" />
                          發郵件
                        </a>
                      </Button>
                      {phone ? (
                        <Button asChild size="sm" variant="ghost">
                          <a href={`tel:${phone}`}>
                            <Phone className="mr-1 h-3.5 w-3.5" />
                            撥打
                          </a>
                        </Button>
                      ) : null}
                      {whatsappPhone ? (
                        <Button asChild size="sm" variant="ghost">
                          <a href={`https://wa.me/${whatsappPhone}`} target="_blank" rel="noopener noreferrer">
                            <MessageCircle className="mr-1 h-3.5 w-3.5" />
                            WhatsApp
                          </a>
                        </Button>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-col gap-2">
                      <div className="grid grid-cols-2 gap-2">
                        <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => quickUpdate(message.id, { status: "in_progress" })}>
                          跟进中
                        </Button>
                        <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => quickUpdate(message.id, { status: "resolved" })}>
                          已回复
                        </Button>
                        <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => quickUpdate(message.id, { priority: "high" })}>
                          高优先级
                        </Button>
                        <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => quickUpdate(message.id, { status: "archived" })}>
                          关闭
                        </Button>
                        <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => quickUpdate(message.id, { status: "spam" })}>
                          垃圾
                        </Button>
                        {message.status === "spam" || message.status === "archived" ? (
                          <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => quickUpdate(message.id, { status: "new" })}>
                            恢复
                          </Button>
                        ) : null}
                      </div>
                      <Button type="button" size="sm" variant="outline" onClick={() => setDetailsMessage(message)}>
                        完整留言
                      </Button>
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/admin/customers/tickets/${message.id}`}>
                          <ExternalLink className="mr-1 h-3.5 w-3.5" />
                          工單詳情
                        </Link>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={pending}
                        onClick={() => runSingleDelete(message.id)}
                        aria-label="刪除此留言"
                        className="justify-start text-destructive hover:text-destructive"
                      >
                        <Trash2 className="mr-1 h-4 w-4" />
                        刪除
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {detailsMessage ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="contact-message-details-title">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border bg-background shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b p-5">
              <div>
                <h2 id="contact-message-details-title" className="text-lg font-semibold">完整留言詳情</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {detailsMessage.name} · {formatDateTime(detailsMessage.createdAt)}
                </p>
              </div>
              <button
                type="button"
                className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                onClick={() => setDetailsMessage(null)}
                aria-label="關閉完整留言詳情"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-5 p-5">
              <div className="grid gap-3 text-sm md:grid-cols-2">
                <DetailItem label="姓名" value={detailsMessage.name} />
                <DetailItem label="公司" value={detailsMessage.companyName} />
                <DetailItem label="郵箱" value={detailsMessage.email} />
                <DetailItem label="電話" value={contactMessagePhone(detailsMessage)} />
                <DetailItem label="主題" value={detailsMessage.subject} />
                <DetailItem label="提交時間" value={formatDateTime(detailsMessage.createdAt)} />
                <DetailItem label="分類" value={contactCategoryLabels[normalizeContactCategory(detailsMessage.category)]} />
                <DetailItem label="優先級" value={contactPriorityLabels[normalizeContactPriority(detailsMessage.priority)]} />
                <DetailItem label="狀態" value={contactStatusLabels[detailsMessage.status as keyof typeof contactStatusLabels] || detailsMessage.status} />
                <DetailItem label="處理時間" value={detailsMessage.handledAt ? formatDateTime(detailsMessage.handledAt) : "—"} />
              </div>
              <div>
                <p className="text-sm font-medium">留言內容</p>
                <p className="mt-2 whitespace-pre-wrap rounded-md bg-muted/30 p-4 text-sm leading-6 text-muted-foreground">
                  {detailsMessage.message}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium">内部备注</p>
                <p className="mt-2 whitespace-pre-wrap rounded-md bg-muted/30 p-4 text-sm leading-6 text-muted-foreground">
                  {detailsMessage.adminNote || "暂无内部备注。内部备注仅后台可见，不会发送给客户。"}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => copyText(detailsMessage.email, "郵箱已複製。")}>
                  複製郵箱
                </Button>
                {contactMessagePhone(detailsMessage) ? (
                  <Button type="button" size="sm" variant="outline" onClick={() => copyText(contactMessagePhone(detailsMessage), "電話已複製。")}>
                    複製電話
                  </Button>
                ) : null}
                <Button type="button" size="sm" variant="outline" onClick={() => copyText(buildFullMessage(detailsMessage), "完整留言已複製。")}>
                  複製完整留言
                </Button>
                <Button asChild size="sm" variant="ghost">
                  <a href={`mailto:${detailsMessage.email}`}>發郵件</a>
                </Button>
                {contactMessagePhone(detailsMessage) ? (
                  <Button asChild size="sm" variant="ghost">
                    <a href={`tel:${contactMessagePhone(detailsMessage)}`}>撥打電話</a>
                  </Button>
                ) : null}
                {normalizeWhatsAppPhone(contactMessagePhone(detailsMessage)) ? (
                  <Button asChild size="sm" variant="ghost">
                    <a href={`https://wa.me/${normalizeWhatsAppPhone(contactMessagePhone(detailsMessage))}`} target="_blank" rel="noopener noreferrer">
                      WhatsApp
                    </a>
                  </Button>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function DetailItem({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="rounded-md border bg-card p-3">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 break-words text-sm">{displayValue(value)}</p>
    </div>
  );
}
