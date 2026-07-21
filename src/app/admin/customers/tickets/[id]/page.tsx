import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { CustomerTicketEditor } from "@/components/admin/customer-ticket-editor";
import { CustomerTicketReplyForm } from "@/components/admin/customer-ticket-reply-form";
import { MarkCustomerTicketRepliesRead } from "@/components/admin/mark-customer-ticket-replies-read";
import { Button } from "@/components/ui/button";
import { safeCustomerTicketReturnTo } from "@/lib/admin/customer-tickets-ui";
import { getAdminCustomerTicketById } from "@/lib/admin/customer-tickets";
import {
  contactCategoryLabels,
  contactPriorityLabels,
  normalizeContactCategory,
  normalizeContactPriority,
  normalizeContactStatus
} from "@/lib/contact";
import { cn } from "@/lib/utils";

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
    second: "2-digit",
    hour12: false
  }).format(value);
}
function InfoItem({ label, value, breakAll = false }: { label: string; value: string; breakAll?: boolean }) {
  return <div className="min-w-0"><dt className="text-xs font-medium text-muted-foreground">{label}</dt><dd className={cn("mt-1 text-sm", breakAll ? "break-all" : "break-words")}>{value || "—"}</dd></div>;
}

export default async function AdminCustomerTicketDetailPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const { id } = await params;
  const returnTo = safeCustomerTicketReturnTo((await searchParams).returnTo);
  const result = await getAdminCustomerTicketById(id);

  if (result.migrationPending) {
    return <AdminShell title="客户工单详情" description="查看客户对话与处理记录。" callbackUrl={returnTo}><p className="rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">客户工单数据库字段尚未完成部署，请先完成迁移。</p></AdminShell>;
  }
  if (result.hasError) {
    return <AdminShell title="客户工单详情" description="查看客户对话与处理记录。" callbackUrl={returnTo}><p className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">客户工单读取失败，请稍后重试。</p></AdminShell>;
  }
  const message = result.message;
  if (!message) notFound();

  const status = normalizeContactStatus(message.status);
  const category = normalizeContactCategory(message.category);
  const priority = normalizeContactPriority(message.priority);
  const customerName = message.user?.name || message.name || "客户";
  const customerEmail = message.user?.email || message.email;
  const hasUnreadCustomerReply = message.replies.some((reply) => reply.senderType === "customer" && !reply.readByAdminAt);
  const replyDisabled = status === "archived" || status === "spam";

  return (
    <AdminShell title="客户工单详情" description="处理登录客户的站内对话、状态与内部备注。" callbackUrl={returnTo}>
      {hasUnreadCustomerReply ? <MarkCustomerTicketRepliesRead id={message.id} returnTo={returnTo} /> : null}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full bg-blue-100 px-2.5 py-1 font-medium text-blue-800">{statusLabels[status]}</span>
          <span className="rounded-full bg-orange-100 px-2.5 py-1 font-medium text-orange-800">{contactPriorityLabels[priority]}</span>
          {hasUnreadCustomerReply ? <span className="rounded-full bg-fuchsia-600 px-2.5 py-1 font-medium text-white">客户有新回复</span> : null}
        </div>
        <Button asChild variant="outline"><Link href={returnTo}>返回客户工单</Link></Button>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <main className="min-w-0 space-y-5">
          <section className="rounded-xl border bg-card p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-base font-semibold">站内对话</h2><span className="text-xs text-muted-foreground">共 {message.replies.length + 1} 条消息</span></div>
            <div className="mt-4 space-y-4">
              <article className="mr-auto max-w-[88%] rounded-xl border bg-muted/40 p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-medium">{customerName}</p><time className="text-xs text-muted-foreground">{formatDateTime(message.createdAt)}</time></div>
                <p className="mt-3 whitespace-pre-wrap break-words leading-7">{message.message}</p>
              </article>
              {message.replies.map((reply) => {
                const fromCustomer = reply.senderType === "customer";
                const sender = fromCustomer
                  ? reply.customerUser?.name || reply.customerUser?.email || customerName
                  : reply.adminUser?.name || reply.adminUser?.email || "管理员";
                return (
                  <article key={reply.id} className={cn("max-w-[88%] rounded-xl border p-4 text-sm", fromCustomer ? "mr-auto bg-muted/40" : "ml-auto border-primary/20 bg-primary/5")}>
                    <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-medium">{sender}</p><time className="text-xs text-muted-foreground">{formatDateTime(reply.sentAt)}</time></div>
                    <p className="mt-3 whitespace-pre-wrap break-words leading-7">{reply.body}</p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {fromCustomer
                        ? reply.readByAdminAt ? `管理员已读 · ${formatDateTime(reply.readByAdminAt)}` : "管理员未读"
                        : reply.readByCustomerAt ? `客户已读 · ${formatDateTime(reply.readByCustomerAt)}` : "客户未读"}
                      {!fromCustomer && reply.sentByEmail ? " · 邮件通知已发送" : ""}
                    </p>
                  </article>
                );
              })}
            </div>
          </section>

          <CustomerTicketReplyForm id={message.id} replyDisabled={replyDisabled} returnTo={returnTo} />

          <details className="rounded-xl border bg-card">
            <summary className="cursor-pointer px-5 py-4 font-medium">活动记录（{message.activities.length}）</summary>
            <div className="space-y-3 border-t p-5">
              {message.activities.length ? message.activities.map((activity) => <article key={activity.id} className="border-l-2 border-muted pl-4 text-sm"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-medium">{activity.title}</p><time className="text-xs text-muted-foreground">{formatDateTime(activity.createdAt)}</time></div>{activity.description ? <p className="mt-1 text-muted-foreground">{activity.description}</p> : null}<p className="mt-1 text-xs text-muted-foreground">{activity.actorName || activity.actorEmail || "系统"}</p></article>) : <p className="text-sm text-muted-foreground">暂无活动记录。</p>}
            </div>
          </details>
        </main>

        <aside className="space-y-5 xl:sticky xl:top-4 xl:self-start">
          <section className="rounded-xl border bg-card p-5 shadow-sm">
            <h2 className="text-base font-semibold">客户与工单信息</h2>
            <dl className="mt-4 grid gap-3">
              <InfoItem label="客户" value={customerName} />
              <InfoItem label="客户邮箱" value={customerEmail} breakAll />
              <InfoItem label="主题" value={message.subject || "无主题"} />
              <InfoItem label="分类" value={contactCategoryLabels[category]} />
              <InfoItem label="创建时间" value={formatDateTime(message.createdAt)} />
              <InfoItem label="最近更新" value={formatDateTime(message.updatedAt)} />
              <InfoItem label="处理时间" value={message.handledAt ? formatDateTime(message.handledAt) : "—"} />
            </dl>
          </section>

          <CustomerTicketEditor id={message.id} status={status} category={category} priority={priority} adminNote={message.adminNote || ""} returnTo={returnTo} />

          <details className="rounded-xl border bg-card">
            <summary className="cursor-pointer px-4 py-3 text-sm font-medium">技术信息</summary>
            <dl className="grid gap-3 border-t p-4">
              <InfoItem label="工单 ID" value={message.id} breakAll />
              <InfoItem label="客户账户 ID" value={message.userId || "—"} breakAll />
              <InfoItem label="处理人 ID" value={message.handledById || "—"} breakAll />
            </dl>
          </details>
        </aside>
      </div>
    </AdminShell>
  );
}
