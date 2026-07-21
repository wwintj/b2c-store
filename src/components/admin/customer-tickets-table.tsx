"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import { bulkUpdateCustomerTickets, updateCustomerTicketFields } from "@/lib/admin/customer-ticket-actions";
import { buildCustomerTicketDetailHref } from "@/lib/admin/customer-tickets-ui";
import {
  contactCategoryLabels,
  contactPriorityLabels,
  normalizeContactCategory,
  normalizeContactPriority,
  normalizeContactStatus
} from "@/lib/contact";
import { cn } from "@/lib/utils";

type CustomerTicketRow = {
  id: string;
  userId: string | null;
  name: string;
  email: string;
  subject: string | null;
  message: string;
  status: string;
  category: string | null;
  priority: string;
  createdAt: Date;
  updatedAt: Date;
  user: { id: string; name: string | null; email: string } | null;
  replies: { id: string; senderType: string; body: string; createdAt: Date; readByAdminAt: Date | null }[];
  activities: { createdAt: Date }[];
  _count: { replies: number };
  unreadCustomerReplyCount: number;
};

type ToastState = { id: number; type: "success" | "error"; message: string } | null;
type BatchAction = "new" | "read" | "in_progress" | "resolved" | "archived";

const statusLabels: Record<string, string> = {
  new: "新工单",
  read: "已读",
  in_progress: "处理中",
  resolved: "已解决",
  archived: "已关闭",
  spam: "垃圾信息"
};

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

function statusClass(status: string) {
  if (status === "new") return "bg-red-100 text-red-700";
  if (status === "in_progress") return "bg-amber-100 text-amber-800";
  if (status === "resolved") return "bg-emerald-100 text-emerald-700";
  if (status === "archived") return "bg-slate-100 text-slate-600";
  return "bg-blue-100 text-blue-700";
}

function priorityClass(priority: string) {
  if (priority === "urgent") return "bg-red-600 text-white";
  if (priority === "high") return "bg-orange-100 text-orange-800";
  if (priority === "low") return "bg-slate-100 text-slate-600";
  return "bg-blue-100 text-blue-700";
}

function nextTicketAction(status: string) {
  if (status === "new" || status === "read") return { label: "设为处理中", status: "in_progress" };
  if (status === "in_progress") return { label: "设为已解决", status: "resolved" };
  if (status === "resolved") return { label: "设为已关闭", status: "archived" };
  return { label: "恢复为新工单", status: "new" };
}

function TicketBadges({ ticket }: { ticket: CustomerTicketRow }) {
  const status = normalizeContactStatus(ticket.status);
  const priority = normalizeContactPriority(ticket.priority);
  const hasUnreadReply = ticket.unreadCustomerReplyCount > 0;
  return (
    <div className="flex flex-wrap gap-1.5">
      <span className={cn("rounded-full px-2 py-1 text-xs font-medium", statusClass(status))}>{statusLabels[status]}</span>
      <span className={cn("rounded-full px-2 py-1 text-xs font-medium", priorityClass(priority))}>{contactPriorityLabels[priority]}</span>
      {hasUnreadReply ? <span className="rounded-full bg-fuchsia-600 px-2 py-1 text-xs font-medium text-white">客户有新回复</span> : null}
    </div>
  );
}

export function CustomerTicketsTable({
  tickets,
  returnTo,
  hasFilters
}: {
  tickets: CustomerTicketRow[];
  returnTo: string;
  hasFilters: boolean;
}) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [toast, setToast] = useState<ToastState>(null);
  const [pending, startTransition] = useTransition();
  const visibleIds = useMemo(() => new Set(tickets.map((ticket) => ticket.id)), [tickets]);
  const allSelected = tickets.length > 0 && selectedIds.length === tickets.length;

  useEffect(() => {
    setSelectedIds((current) => current.filter((id) => visibleIds.has(id)));
  }, [visibleIds]);

  function runBatch(action: BatchAction) {
    if (!selectedIds.length) return;
    startTransition(async () => {
      const formData = new FormData();
      formData.set("action", action);
      formData.set("returnTo", returnTo);
      selectedIds.forEach((id) => formData.append("ids", id));
      try {
        const result = await bulkUpdateCustomerTickets(null, formData);
        if (!result.ok) {
          setToast({ id: Date.now(), type: "error", message: result.message });
          return;
        }
        setSelectedIds([]);
        setToast({ id: Date.now(), type: "success", message: result.message });
        router.refresh();
      } catch {
        setToast({ id: Date.now(), type: "error", message: "批量更新失败，请稍后重试。" });
      }
    });
  }

  function quickUpdate(ticket: CustomerTicketRow, update: { status?: string; priority?: string }) {
    startTransition(async () => {
      const formData = new FormData();
      formData.set("ticketId", ticket.id);
      formData.set("returnTo", returnTo);
      if (update.status) formData.set("status", update.status);
      if (update.priority) formData.set("priority", update.priority);
      try {
        const result = await updateCustomerTicketFields(null, formData);
        setToast({ id: Date.now(), type: result.ok ? "success" : "error", message: result.message });
        if (result.ok) router.refresh();
      } catch {
        setToast({ id: Date.now(), type: "error", message: "客户工单更新失败，请稍后重试。" });
      }
    });
  }

  if (!tickets.length) {
    return (
      <div className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">
        <p className="font-medium text-foreground">{hasFilters ? "当前筛选条件下没有客户工单" : "暂无客户工单"}</p>
        <p className="mt-1">{hasFilters ? "请调整或清除筛选条件。" : "登录客户提交支持请求后会显示在这里。"}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {toast ? <AdminToast key={toast.id} type={toast.type} message={toast.message} /> : null}
      {selectedIds.length ? (
        <div className="flex flex-col gap-3 rounded-xl border border-primary/25 bg-primary/5 p-4 lg:flex-row lg:items-center lg:justify-between">
          <p className="text-sm font-medium">已选择当前页 {selectedIds.length} 条客户工单</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={pending} onClick={() => runBatch("read")}>标记已读</Button>
            <Button size="sm" variant="outline" disabled={pending} onClick={() => runBatch("in_progress")}>设为处理中</Button>
            <Button size="sm" variant="outline" disabled={pending} onClick={() => runBatch("resolved")}>设为已解决</Button>
            <Button size="sm" variant="outline" disabled={pending} onClick={() => runBatch("archived")}>设为已关闭</Button>
            <Button size="sm" variant="outline" disabled={pending} onClick={() => runBatch("new")}>恢复为新工单</Button>
          </div>
        </div>
      ) : null}

      <div className="hidden overflow-x-auto rounded-xl border lg:block">
        <table className="w-full min-w-[980px] table-fixed text-left text-sm">
          <thead className="bg-muted/40">
            <tr>
              <th className="w-12 px-3 py-3"><input type="checkbox" checked={allSelected} onChange={() => setSelectedIds(allSelected ? [] : tickets.map((ticket) => ticket.id))} aria-label="选择当前页全部客户工单" /></th>
              <th className="w-[190px] px-3 py-3 font-medium">客户</th>
              <th className="px-3 py-3 font-medium">工单</th>
              <th className="w-[110px] px-3 py-3 font-medium">分类</th>
              <th className="w-[200px] px-3 py-3 font-medium">状态</th>
              <th className="w-[115px] px-3 py-3 font-medium">更新时间</th>
              <th className="w-[350px] px-3 py-3 font-medium">操作</th>
            </tr>
          </thead>
          <tbody>
            {tickets.map((ticket) => {
              const category = normalizeContactCategory(ticket.category);
              const hasUnreadReply = ticket.unreadCustomerReplyCount > 0;
              const next = nextTicketAction(ticket.status);
              const priority = normalizeContactPriority(ticket.priority);
              return (
                <tr key={ticket.id} className={cn("border-t align-top", (ticket.status === "new" || hasUnreadReply) && "bg-amber-50/40", ticket.status === "archived" && "bg-muted/30 text-muted-foreground")}>
                  <td className="px-3 py-4"><input type="checkbox" checked={selectedIds.includes(ticket.id)} onChange={() => setSelectedIds((current) => current.includes(ticket.id) ? current.filter((id) => id !== ticket.id) : [...current, ticket.id])} aria-label={`选择工单 ${ticket.subject || ticket.id}`} /></td>
                  <td className="px-3 py-4"><p className="break-words font-medium">{ticket.user?.name || ticket.name || "客户"}</p><p className="mt-1 break-all text-xs text-muted-foreground">{ticket.user?.email || ticket.email}</p><p className="mt-2 text-xs text-muted-foreground">提交于 {formatDateTime(ticket.createdAt)}</p></td>
                  <td className="px-3 py-4"><p className="line-clamp-2 font-medium">{ticket.subject || "无主题"}</p><p className="mt-2 line-clamp-2 whitespace-pre-wrap text-xs leading-5 text-muted-foreground">{ticket.message}</p><p className="mt-2 text-xs text-muted-foreground">{ticket._count.replies} 条回复</p></td>
                  <td className="px-3 py-4 text-xs">{contactCategoryLabels[category]}</td>
                  <td className="px-3 py-4"><TicketBadges ticket={ticket} /></td>
                  <td className="px-3 py-4 text-xs text-muted-foreground">{formatDateTime(ticket.updatedAt)}</td>
                  <td className="px-3 py-4"><div className="flex flex-nowrap items-center gap-2 whitespace-nowrap"><Button asChild size="sm"><Link href={buildCustomerTicketDetailHref(ticket.id, returnTo)}>查看详情</Link></Button><Button size="sm" variant="outline" disabled={pending} onClick={() => quickUpdate(ticket, { status: next.status })}>{next.label}</Button>{priority !== "high" && priority !== "urgent" ? <Button size="sm" variant="outline" disabled={pending} onClick={() => quickUpdate(ticket, { priority: "high" })}>设为高优先级</Button> : null}</div></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="grid gap-3 lg:hidden">
        {tickets.map((ticket) => {
          const category = normalizeContactCategory(ticket.category);
          return (
            <article key={ticket.id} className="min-w-0 rounded-xl border bg-card p-4 shadow-sm">
              <div className="flex items-start gap-3"><input className="mt-1" type="checkbox" checked={selectedIds.includes(ticket.id)} onChange={() => setSelectedIds((current) => current.includes(ticket.id) ? current.filter((id) => id !== ticket.id) : [...current, ticket.id])} aria-label={`选择工单 ${ticket.subject || ticket.id}`} /><div className="min-w-0 flex-1"><p className="font-semibold">{ticket.user?.name || ticket.name || "客户"}</p><p className="mt-1 break-all text-xs text-muted-foreground">{ticket.user?.email || ticket.email}</p></div></div>
              <h3 className="mt-4 break-words font-medium">{ticket.subject || "无主题"}</h3>
              <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{ticket.message}</p>
              <div className="mt-3"><TicketBadges ticket={ticket} /></div>
              <p className="mt-3 text-xs text-muted-foreground">{contactCategoryLabels[category]} · 更新于 {formatDateTime(ticket.updatedAt)}</p>
              <div className="mt-4 flex flex-wrap gap-2"><Button asChild size="sm"><Link href={buildCustomerTicketDetailHref(ticket.id, returnTo)}>查看详情</Link></Button><Button size="sm" variant="outline" disabled={pending} onClick={() => quickUpdate(ticket, { status: nextTicketAction(ticket.status).status })}>{nextTicketAction(ticket.status).label}</Button></div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
