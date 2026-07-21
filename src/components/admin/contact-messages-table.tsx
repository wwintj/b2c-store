"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import { buildGuestInquiryDetailHref } from "@/lib/admin/contact-messages-ui";
import { bulkUpdateContactMessages, updateContactMessageLeadFields } from "@/lib/contact-actions";
import { parseProductInquiryMessage } from "@/lib/contact-product-context";
import {
  contactMessagePhone,
  contactPriorityLabels,
  contactStatusLabels,
  normalizeContactPriority,
  normalizeContactStatus
} from "@/lib/contact";
import { cn } from "@/lib/utils";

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
  updatedAt: Date;
  replies: { id: string }[];
  followUpNotes: { id: string; createdAt: Date }[];
  _count: { replies: number; followUpNotes: number };
};

type ToastState = { id: number; type: "success" | "error"; message: string } | null;
type BatchAction = "read" | "in_progress" | "resolved" | "archived" | "spam";

function formatDateTime(value: Date) {
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(value);
}

function valueOrDash(value: string | null | undefined) {
  return value?.trim() || "—";
}

function statusBadgeClass(status: string) {
  if (status === "new") return "bg-red-100 text-red-700";
  if (status === "in_progress") return "bg-amber-100 text-amber-800";
  if (status === "resolved") return "bg-emerald-100 text-emerald-700";
  if (status === "archived") return "bg-slate-100 text-slate-600";
  if (status === "spam") return "bg-zinc-200 text-zinc-700";
  return "bg-blue-100 text-blue-700";
}

function priorityBadgeClass(priority: string) {
  if (priority === "urgent") return "bg-red-600 text-white shadow-sm";
  if (priority === "high") return "bg-orange-100 text-orange-800";
  if (priority === "low") return "bg-slate-100 text-slate-600";
  return "bg-blue-100 text-blue-700";
}

function nextLeadAction(status: string) {
  if (status === "new" || status === "read") return { label: "设为跟进中", status: "in_progress" };
  if (status === "in_progress") return { label: "设为已处理", status: "resolved" };
  if (status === "resolved") return { label: "设为已关闭", status: "archived" };
  return { label: "恢复为新询盘", status: "new" };
}

function InquiryBadges({ message }: { message: ContactTableMessage }) {
  const priority = normalizeContactPriority(message.priority);
  const status = normalizeContactStatus(message.status);
  return (
    <div className="flex flex-wrap gap-1.5">
      <span className={cn("rounded-full px-2 py-1 text-xs font-medium", priorityBadgeClass(priority))}>{contactPriorityLabels[priority]}</span>
      <span className={cn("rounded-full px-2 py-1 text-xs font-medium", statusBadgeClass(status))}>{contactStatusLabels[status]}</span>
      {message.replies.length ? <span className="rounded-full bg-fuchsia-600 px-2 py-1 text-xs font-medium text-white">有新回复</span> : null}
    </div>
  );
}

export function ContactMessagesTable({
  messages,
  hasFilters = false,
  returnTo
}: {
  messages: ContactTableMessage[];
  hasFilters?: boolean;
  returnTo: string;
}) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [toast, setToast] = useState<ToastState>(null);
  const [pending, startTransition] = useTransition();
  const visibleIds = useMemo(() => new Set(messages.map((message) => message.id)), [messages]);
  const allSelected = messages.length > 0 && selectedIds.length === messages.length;

  useEffect(() => {
    setSelectedIds((current) => current.filter((id) => visibleIds.has(id)));
  }, [visibleIds]);

  function showToast(type: "success" | "error", message: string) {
    setToast({ id: Date.now(), type, message });
  }

  function toggleSelection(id: string) {
    setSelectedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  function toggleSelectAll() {
    setSelectedIds(allSelected ? [] : messages.map((message) => message.id));
  }

  function runBulkAction(action: BatchAction) {
    if (!selectedIds.length) return;
    startTransition(async () => {
      const formData = new FormData();
      formData.set("action", action);
      formData.set("returnTo", returnTo);
      selectedIds.forEach((id) => formData.append("ids", id));
      try {
        const result = await bulkUpdateContactMessages(formData);
        if (!result.ok) {
          showToast("error", result.message || "批量操作失败，请稍后重试。");
          return;
        }
        setSelectedIds([]);
        showToast("success", result.message || "批量操作已完成。");
        router.refresh();
      } catch {
        showToast("error", "批量操作失败，请稍后重试。");
      }
    });
  }

  function quickUpdate(id: string, update: { status?: string; priority?: string }) {
    startTransition(async () => {
      const formData = new FormData();
      formData.set("id", id);
      formData.set("returnTo", returnTo);
      if (update.status) formData.set("status", update.status);
      if (update.priority) formData.set("priority", update.priority);
      try {
        const result = await updateContactMessageLeadFields(formData);
        if (!result.ok) {
          showToast("error", result.message || "更新失败，请稍后重试。");
          return;
        }
        showToast("success", result.message || "询盘已更新。");
        router.refresh();
      } catch {
        showToast("error", "更新失败，请稍后重试。");
      }
    });
  }

  function RowActions({
    message,
    layout = "desktop"
  }: {
    message: ContactTableMessage;
    layout?: "desktop" | "mobile";
  }) {
    const next = nextLeadAction(message.status);
    const priority = normalizeContactPriority(message.priority);
    return (
      <div className={cn(
        "flex gap-2",
        layout === "desktop"
          ? "flex-nowrap items-center whitespace-nowrap"
          : "flex-wrap"
      )}>
        <Button asChild size="sm" className="shrink-0"><Link href={buildGuestInquiryDetailHref(message.id, returnTo)}>查看详情</Link></Button>
        <Button type="button" size="sm" variant="outline" className="shrink-0" disabled={pending} onClick={() => quickUpdate(message.id, { status: next.status })}>{next.label}</Button>
        {priority !== "high" && priority !== "urgent" ? <Button type="button" size="sm" variant="outline" className="shrink-0" disabled={pending} onClick={() => quickUpdate(message.id, { priority: "high" })}>设为高优先级</Button> : null}
      </div>
    );
  }

  if (!messages.length) {
    return (
      <div className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">
        <p className="font-medium text-foreground">{hasFilters ? "当前筛选条件下没有匹配询盘" : "暂无访客询盘"}</p>
        <p className="mt-1">{hasFilters ? "可以清除筛选查看全部访客询盘。" : "尚未收到未登录访客提交的留言。"}</p>
        {hasFilters ? <Button asChild size="sm" variant="outline" className="mt-3"><Link href="/admin/contact/messages#contact-results">清除筛选</Link></Button> : null}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {toast ? <AdminToast key={toast.id} type={toast.type} message={toast.message} /> : null}

      {selectedIds.length ? (
        <div className="flex flex-col gap-3 rounded-xl border border-primary/25 bg-primary/5 p-4 lg:flex-row lg:items-center lg:justify-between">
          <p className="text-sm font-medium">已选择当前页 {selectedIds.length} 条询盘</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => runBulkAction("read")}>标记已读</Button>
            <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => runBulkAction("in_progress")}>设为跟进中</Button>
            <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => runBulkAction("resolved")}>设为已处理</Button>
            <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => runBulkAction("archived")}>设为已关闭</Button>
            <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => runBulkAction("spam")}>标记垃圾信息</Button>
          </div>
        </div>
      ) : null}

      <div className="hidden overflow-x-auto rounded-xl border lg:block">
        <table className="w-full min-w-[990px] table-fixed text-left text-sm">
          <thead className="bg-muted/40">
            <tr><th className="w-12 px-3 py-3"><input type="checkbox" checked={allSelected} onChange={toggleSelectAll} aria-label="选择当前页全部询盘" className="h-4 w-4" /></th><th className="w-[145px] px-3 py-3 font-medium">客户</th><th className="w-[185px] px-3 py-3 font-medium">询盘</th><th className="w-[100px] px-3 py-3 font-medium">来源</th><th className="w-[82px] px-3 py-3 font-medium">优先级</th><th className="w-[90px] px-3 py-3 font-medium">状态</th><th className="w-[340px] px-3 py-3 font-medium">操作</th></tr>
          </thead>
          <tbody>
            {messages.map((message) => {
              const inquiry = parseProductInquiryMessage(message.message);
              const priority = normalizeContactPriority(message.priority);
              const status = normalizeContactStatus(message.status);
              const phone = contactMessagePhone(message);
              return (
                <tr key={message.id} className={cn("border-t align-top", (message.status === "new" || message.replies.length || priority === "urgent") && "bg-amber-50/40", (message.status === "archived" || message.status === "spam") && "bg-muted/30 text-muted-foreground")}>
                  <td className="px-3 py-4"><input type="checkbox" checked={selectedIds.includes(message.id)} onChange={() => toggleSelection(message.id)} aria-label={`选择询盘 ${message.name}`} className="h-4 w-4" /></td>
                  <td className="px-3 py-4"><p className="break-words font-medium">{message.name}</p>{message.companyName ? <p className="mt-1 break-words text-xs text-muted-foreground">{message.companyName}</p> : null}<p className="mt-2 break-all text-xs">{message.email}</p>{phone ? <p className="mt-1 break-all text-xs text-muted-foreground">{phone}</p> : null}<p className="mt-2 text-xs text-muted-foreground">{formatDateTime(message.createdAt)}</p></td>
                  <td className="px-3 py-4"><p className="line-clamp-2 font-medium">{valueOrDash(message.subject)}</p><p className="mt-2 line-clamp-3 whitespace-pre-wrap text-xs leading-5 text-muted-foreground">{inquiry.customerMessage}</p><div className="mt-3 flex flex-wrap gap-1.5 text-xs text-muted-foreground"><span>{message._count.replies} 条回复</span><span>·</span><span>{message._count.followUpNotes} 条跟进</span>{message.adminNote ? <><span>·</span><span>有内部备注</span></> : null}</div></td>
                  <td className="px-3 py-4"><span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">{inquiry.context ? "产品咨询" : "联系我们"}</span>{inquiry.context ? <p className="mt-2 truncate text-xs text-muted-foreground" title={inquiry.context.productTitle}>{inquiry.context.productTitle}</p> : null}</td>
                  <td className="px-3 py-4"><span className={cn("inline-flex rounded-full px-2 py-1 text-xs font-medium", priorityBadgeClass(priority))}>{contactPriorityLabels[priority]}</span></td>
                  <td className="px-3 py-4"><span className={cn("inline-flex rounded-full px-2 py-1 text-xs font-medium", statusBadgeClass(status))}>{contactStatusLabels[status]}</span>{message.replies.length ? <span className="mt-2 inline-flex rounded-full bg-fuchsia-600 px-2 py-1 text-xs font-medium text-white">有新回复</span> : null}</td>
                  <td className="px-3 py-4"><RowActions message={message} layout="desktop" /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="grid gap-3 lg:hidden">
        {messages.map((message) => {
          const inquiry = parseProductInquiryMessage(message.message);
          const phone = contactMessagePhone(message);
          return (
            <article key={message.id} className="min-w-0 rounded-xl border bg-card p-4 shadow-sm">
              <div className="flex items-start gap-3"><input type="checkbox" checked={selectedIds.includes(message.id)} onChange={() => toggleSelection(message.id)} aria-label={`选择询盘 ${message.name}`} className="mt-1 h-4 w-4 shrink-0" /><div className="min-w-0 flex-1"><div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><h3 className="break-words font-semibold">{message.name}</h3>{message.companyName ? <p className="mt-1 break-words text-sm text-muted-foreground">{message.companyName}</p> : null}</div><InquiryBadges message={message} /></div></div></div>
              <h4 className="mt-4 break-words font-medium">{valueOrDash(message.subject)}</h4><p className="mt-2 line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{inquiry.customerMessage}</p>
              <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground"><span>{inquiry.context ? `产品咨询 · ${inquiry.context.productTitle}` : "联系我们"}</span><span>{message._count.replies} 条回复</span><span>{message._count.followUpNotes} 条跟进</span>{message.adminNote ? <span>有内部备注</span> : null}</div>
              <div className="mt-4 space-y-1 text-sm"><p className="break-all">{message.email}</p>{phone ? <p className="break-all text-muted-foreground">{phone}</p> : null}<p className="text-xs text-muted-foreground">{formatDateTime(message.createdAt)}</p></div>
              <div className="mt-4"><RowActions message={message} layout="mobile" /></div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
