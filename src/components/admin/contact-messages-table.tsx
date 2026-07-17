"use client";

import Link from "next/link";
import { Copy, ExternalLink, Mail, MessageCircle, Phone, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { ContactFollowUpNotesPanel } from "@/components/admin/contact-follow-up-notes-panel";
import { Button } from "@/components/ui/button";
import { bulkUpdateContactMessages, deleteContactMessage, updateContactMessageLeadFields } from "@/lib/contact-actions";
import { parseProductInquiryMessage } from "@/lib/contact-product-context";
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
  followUpNotes: {
    id: string;
    content: string;
    createdAt: Date;
    updatedAt: Date;
  }[];
  activities: {
    id: string;
    type: string;
    title: string;
    description: string | null;
    fromValue: string | null;
    toValue: string | null;
    metadata: unknown;
    actorUserId: string | null;
    actorName: string | null;
    actorEmail: string | null;
    createdAt: Date;
  }[];
};

type ToastState = {
  id: number;
  type: "success" | "error";
  message: string;
} | null;

const contactUsSourceLabel = "联系我们";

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
  const productInquiry = parseProductInquiryMessage(message.message);
  return [
    `姓名：${displayValue(message.name)}`,
    `邮箱：${displayValue(message.email)}`,
    `电话：${displayValue(phone)}`,
    `公司：${displayValue(message.companyName)}`,
    `主题：${displayValue(message.subject)}`,
    productInquiry.context ? `来源：产品咨询` : null,
    productInquiry.context ? `产品：${productInquiry.context.productTitle}` : null,
    productInquiry.context ? `Slug：${productInquiry.context.productSlug}` : null,
    `提交时间：${formatDateTime(message.createdAt)}`,
    "",
    "留言：",
    productInquiry.customerMessage
  ].filter((item): item is string => item !== null).join("\n");
}

function getNextLeadAction(message: ContactTableMessage) {
  if (message.status === "new" || message.status === "read") {
    return { label: "跟进中", status: "in_progress" };
  }
  if (message.status === "in_progress") {
    return { label: "已回复", status: "resolved" };
  }
  if (message.status === "resolved") {
    return { label: "关闭", status: "archived" };
  }
  return { label: "恢复", status: "new" };
}

export function ContactMessagesTable({
  messages,
  hasFilters = false
}: {
  messages: ContactTableMessage[];
  hasFilters?: boolean;
}) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [toast, setToast] = useState<ToastState>(null);
  const [detailsMessage, setDetailsMessage] = useState<ContactTableMessage | null>(null);
  const detailsMessageId = detailsMessage?.id;
  const [noteDraft, setNoteDraft] = useState("");
  const [pending, startTransition] = useTransition();
  const allSelected = useMemo(
    () => messages.length > 0 && selectedIds.length === messages.length,
    [messages.length, selectedIds.length]
  );

  useEffect(() => {
    if (!detailsMessageId) return;
    const updatedMessage = messages.find((message) => message.id === detailsMessageId);
    if (updatedMessage) {
      setDetailsMessage(updatedMessage);
      setNoteDraft(updatedMessage.adminNote || "");
    }
  }, [messages, detailsMessageId]);

  useEffect(() => {
    if (!detailsMessage) return;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [detailsMessage]);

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
        if (detailsMessage?.id === id) {
          setDetailsMessage(null);
        }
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

  function openDetails(message: ContactTableMessage) {
    setDetailsMessage(message);
    setNoteDraft(message.adminNote || "");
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

  function saveInternalNote() {
    if (!detailsMessage) return;

    startTransition(async () => {
      const formData = new FormData();
      formData.append("id", detailsMessage.id);
      formData.append("adminNote", noteDraft);

      try {
        const result = await updateContactMessageLeadFields(formData);
        if (!result.ok) {
          showToast("error", result.message || "内部备注保存失败，请稍后再试。");
          return;
        }
        setDetailsMessage({ ...detailsMessage, adminNote: noteDraft || null });
        showToast("success", result.message || "内部备注已保存。");
        router.refresh();
      } catch {
        showToast("error", "内部备注保存失败，请稍后再试。");
      }
    });
  }

  if (messages.length === 0) {
    return (
      <div className="rounded-md border p-5 text-sm text-muted-foreground">
        {hasFilters ? (
          <div className="space-y-3">
            <div>
              <p className="font-medium text-foreground">当前筛选条件下没有匹配留言</p>
              <p className="mt-1">可以重置筛选查看全部访客留言。</p>
            </div>
            <Button asChild size="sm" variant="outline">
              <Link href="/admin/contact/messages">重置筛选</Link>
            </Button>
          </div>
        ) : (
          <div>
            <p className="font-medium text-foreground">暂无访客留言</p>
            <p className="mt-1">当前还没有来自 Contact Us 表单的留言。</p>
          </div>
        )}
      </div>
    );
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
        <table className="w-full min-w-[1040px] text-left text-sm">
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
              <th className="px-3 py-2 font-medium">管理</th>
            </tr>
          </thead>
          <tbody>
            {messages.map((message) => {
              const phone = contactMessagePhone(message);
              const nextAction = getNextLeadAction(message);
              const productInquiry = parseProductInquiryMessage(message.message);
              const messagePreview = productInquiry.customerMessage;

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
                      <span className="w-fit rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">
                        {contactUsSourceLabel}
                      </span>
                      {productInquiry.context ? (
                        <span className="w-fit rounded-full bg-blue-100 px-2 py-1 text-xs font-medium text-blue-700">产品咨询</span>
                      ) : null}
                      {message.status === "new" || message.replies.length ? (
                        <span className="w-fit rounded-full bg-red-600 px-2 py-1 text-xs font-medium text-white">未讀</span>
                      ) : null}
                      {productInquiry.context ? (
                        <span className="max-w-[160px] truncate text-xs text-muted-foreground" title={productInquiry.context.productTitle}>
                          {productInquiry.context.productTitle}
                        </span>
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
                    <p className="line-clamp-3 whitespace-pre-wrap leading-5">{messagePreview}</p>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex min-w-[220px] flex-wrap gap-2">
                      <Button type="button" size="sm" variant="outline" onClick={() => openDetails(message)}>
                        详情
                      </Button>
                      <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => quickUpdate(message.id, { status: nextAction.status })}>
                        {nextAction.label}
                      </Button>
                      {message.priority !== "high" && message.priority !== "urgent" ? (
                        <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => quickUpdate(message.id, { priority: "high" })}>
                          高优先级
                        </Button>
                      ) : null}
                      <Button asChild size="sm" variant="ghost">
                        <Link href={`/admin/contact/messages/${message.id}`} aria-label="打开访客留言详情页">
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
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
        (() => {
          const productInquiry = parseProductInquiryMessage(detailsMessage.message);
          const detailsCustomerMessage = productInquiry.customerMessage;

          return (
        <div className="fixed inset-0 z-50 flex items-center justify-center overscroll-contain bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="contact-message-details-title">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border bg-background shadow-xl">
            <div className="shrink-0 border-b p-5">
              <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="contact-message-details-title" className="text-lg font-semibold">完整留言詳情</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {detailsMessage.name} · {formatDateTime(detailsMessage.createdAt)}
                </p>
                <Link href={`/admin/contact/messages/${detailsMessage.id}`} className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                  打开详情页
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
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
            </div>
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-5">
              <div className="grid gap-3 text-sm md:grid-cols-2">
                <DetailItem label="姓名" value={detailsMessage.name} />
                <DetailItem label="公司" value={detailsMessage.companyName} />
                <DetailItem label="郵箱" value={detailsMessage.email} />
                <DetailItem label="電話" value={contactMessagePhone(detailsMessage)} />
                <DetailItem label="来源" value={contactUsSourceLabel} />
                {productInquiry.context ? (
                  <>
                    <DetailItem label="来源类型" value="产品咨询" />
                    <DetailItem label="产品" value={productInquiry.context.productTitle} />
                    <DetailItem label="产品 Slug" value={productInquiry.context.productSlug} />
                  </>
                ) : null}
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
                  {detailsCustomerMessage}
                </p>
              </div>
              <ContactFollowUpNotesPanel
                contactMessageId={detailsMessage.id}
                notes={detailsMessage.followUpNotes}
                activities={detailsMessage.activities}
                mode="modal"
                limit={10}
                allowSortToggle={false}
                detailHref={`/admin/contact/messages/${detailsMessage.id}`}
              />
              <div>
                <p className="text-sm font-medium">快速联系</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => copyText(detailsMessage.email, "郵箱已複製。")}>
                    <Copy className="mr-1 h-3.5 w-3.5" />
                    複製郵箱
                  </Button>
                  {contactMessagePhone(detailsMessage) ? (
                    <Button type="button" size="sm" variant="outline" onClick={() => copyText(contactMessagePhone(detailsMessage), "電話已複製。")}>
                      <Copy className="mr-1 h-3.5 w-3.5" />
                      複製電話
                    </Button>
                  ) : null}
                  <Button type="button" size="sm" variant="outline" onClick={() => copyText(buildFullMessage(detailsMessage), "完整留言已複製。")}>
                    <Copy className="mr-1 h-3.5 w-3.5" />
                    複製完整留言
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <a href={`mailto:${detailsMessage.email}`}>
                      <Mail className="mr-1 h-3.5 w-3.5" />
                      發郵件
                    </a>
                  </Button>
                  {contactMessagePhone(detailsMessage) ? (
                    <Button asChild size="sm" variant="outline">
                      <a href={`tel:${contactMessagePhone(detailsMessage)}`}>
                        <Phone className="mr-1 h-3.5 w-3.5" />
                        撥打電話
                      </a>
                    </Button>
                  ) : null}
                  {normalizeWhatsAppPhone(contactMessagePhone(detailsMessage)) ? (
                    <Button asChild size="sm" variant="outline">
                      <a href={`https://wa.me/${normalizeWhatsAppPhone(contactMessagePhone(detailsMessage))}`} target="_blank" rel="noopener noreferrer">
                        <MessageCircle className="mr-1 h-3.5 w-3.5" />
                        WhatsApp
                      </a>
                    </Button>
                  ) : null}
                </div>
              </div>
              <div>
                <p className="text-sm font-medium">状态处理</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {Object.entries(contactStatusLabels).map(([status, label]) => (
                    <Button
                      key={status}
                      type="button"
                      size="sm"
                      variant={detailsMessage.status === status ? "default" : "outline"}
                      disabled={pending}
                      onClick={() => quickUpdate(detailsMessage.id, { status })}
                    >
                      {label}
                    </Button>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-sm font-medium">优先级</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(["high", "normal", "low"] as const).map((priority) => (
                    <Button
                      key={priority}
                      type="button"
                      size="sm"
                      variant={normalizeContactPriority(detailsMessage.priority) === priority ? "default" : "outline"}
                      disabled={pending}
                      onClick={() => quickUpdate(detailsMessage.id, { priority })}
                    >
                      {contactPriorityLabels[priority]}
                    </Button>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-sm font-medium">内部备注</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  适合记录长期背景信息，例如客户偏好、预算、沟通注意事项。具体沟通过程建议记录在“跟进记录”中。
                </p>
                <textarea
                  value={noteDraft}
                  onChange={(event) => setNoteDraft(event.target.value)}
                  rows={4}
                  className="mt-2 w-full rounded-md border bg-background px-3 py-2 text-sm"
                  placeholder="记录跟进情况、客户需求、下一步安排..."
                />
                <Button type="button" size="sm" className="mt-2" disabled={pending} onClick={saveInternalNote}>
                  保存备注
                </Button>
              </div>
            </div>
            <div className="flex shrink-0 flex-col gap-2 border-t bg-background p-4 sm:flex-row sm:items-center sm:justify-between">
              <Button type="button" size="sm" variant="outline" onClick={() => setDetailsMessage(null)}>
                关闭
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={pending}
                onClick={() => runSingleDelete(detailsMessage.id)}
                aria-label="刪除此留言"
                className="text-destructive hover:text-destructive"
              >
                <Trash2 className="mr-1 h-4 w-4" />
                删除留言
              </Button>
            </div>
          </div>
        </div>
          );
        })()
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
