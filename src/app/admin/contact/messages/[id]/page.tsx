import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { ContactFollowUpNotesPanel } from "@/components/admin/contact-follow-up-notes-panel";
import { ContactMessageEditor } from "@/components/admin/contact-message-editor";
import { ContactMessageReplyForm } from "@/components/admin/contact-message-reply-form";
import { GuestInquiryQuickContact } from "@/components/admin/guest-inquiry-quick-contact";
import { MarkGuestInquiryRepliesRead } from "@/components/admin/mark-guest-inquiry-replies-read";
import { Button } from "@/components/ui/button";
import { safeGuestInquiryReturnTo } from "@/lib/admin/contact-messages-ui";
import {
  contactCategoryLabels,
  contactMessagePhone,
  contactPriorityLabels,
  contactStatusLabels,
  getContactMessageById,
  normalizeContactCategory,
  normalizeContactPriority,
  normalizeContactStatus
} from "@/lib/contact";
import { parseProductInquiryMessage } from "@/lib/contact-product-context";
import { getNotificationSettings } from "@/lib/settings/notification-settings";

function isEmailConfigured(settings: Awaited<ReturnType<typeof getNotificationSettings>>) {
  if (!settings.emailEnabled || settings.emailProvider === "disabled") return false;
  if (settings.emailProvider === "gmail_api") {
    return Boolean(settings.gmailClientId && settings.gmailClientSecret && settings.gmailRefreshToken && settings.gmailSenderEmail);
  }
  return Boolean(settings.smtpHost && settings.smtpPort && settings.smtpUser && settings.smtpPassword);
}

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

function InfoItem({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0"><dt className="text-xs font-medium text-muted-foreground">{label}</dt><dd className="mt-1 break-words text-sm">{value || "—"}</dd></div>;
}

export default async function AdminGuestInquiryDetailPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const returnTo = safeGuestInquiryReturnTo(query.returnTo);
  const result = await getContactMessageById(id, "guest");

  if (result.migrationPending) {
    return <AdminShell title="访客询盘详情" description="查看访客询盘、回复和跟进记录。" callbackUrl={returnTo}><p className="rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">询盘数据库迁移尚未完成，请先完成部署迁移。</p></AdminShell>;
  }
  if (result.hasError) {
    return <AdminShell title="访客询盘详情" description="查看访客询盘、回复和跟进记录。" callbackUrl={returnTo}><p className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">访客询盘读取失败，请稍后重试。</p></AdminShell>;
  }
  const message = result.message;
  if (!message) notFound();

  const status = normalizeContactStatus(message.status);
  const category = normalizeContactCategory(message.category);
  const priority = normalizeContactPriority(message.priority);
  const phone = contactMessagePhone(message);
  const productInquiry = parseProductInquiryMessage(message.message);
  const notificationSettings = await getNotificationSettings();
  const emailConfigured = isEmailConfigured(notificationSettings);
  const defaultReplySubject = message.subject ? `Re: ${message.subject}` : `Re: Contact message from ${message.name}`;
  const hasUnreadCustomerReply = message.replies.some((reply) => reply.senderType === "customer" && !reply.readByAdminAt);
  const fullInquiry = [
    `姓名：${message.name}`,
    `公司：${message.companyName || "—"}`,
    `邮箱：${message.email}`,
    `电话：${phone || "—"}`,
    `主题：${message.subject || "—"}`,
    productInquiry.context ? `产品：${productInquiry.context.productTitle}` : null,
    "",
    productInquiry.customerMessage
  ].filter((line): line is string => line !== null).join("\n");

  return (
    <AdminShell title="访客询盘详情" description="集中处理客户信息、邮件回复、跟进记录与状态。" callbackUrl={returnTo}>
      {hasUnreadCustomerReply ? <MarkGuestInquiryRepliesRead id={message.id} returnTo={returnTo} /> : null}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2 text-xs"><span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">{contactStatusLabels[status]}</span><span className="rounded-full bg-orange-100 px-2.5 py-1 font-medium text-orange-800">{contactPriorityLabels[priority]}</span>{hasUnreadCustomerReply ? <span className="rounded-full bg-fuchsia-600 px-2.5 py-1 font-medium text-white">有新回复</span> : null}</div>
        <Button asChild variant="outline"><Link href={returnTo}>返回访客询盘</Link></Button>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <main className="min-w-0 space-y-5">
          <section className="rounded-xl border bg-card p-5 shadow-sm">
            <h2 className="text-base font-semibold">客户与询盘信息</h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <InfoItem label="姓名" value={message.name} /><InfoItem label="公司" value={message.companyName || "—"} /><InfoItem label="邮箱" value={message.email} /><InfoItem label="电话" value={phone || "—"} /><InfoItem label="主题" value={message.subject || "—"} /><InfoItem label="提交时间" value={formatDateTime(message.createdAt)} /><InfoItem label="来源" value={productInquiry.context ? "产品咨询" : "联系我们"} /><InfoItem label="分类" value={contactCategoryLabels[category]} /><InfoItem label="处理时间" value={message.handledAt ? formatDateTime(message.handledAt) : "—"} />
            </dl>
          </section>

          {productInquiry.context ? <section className="rounded-xl border bg-blue-50/40 p-5"><h2 className="text-base font-semibold">产品咨询上下文</h2><dl className="mt-4 grid gap-4 sm:grid-cols-2"><InfoItem label="产品" value={productInquiry.context.productTitle} /><InfoItem label="产品 Slug" value={productInquiry.context.productSlug} />{productInquiry.context.sourceLocale ? <InfoItem label="来源语言" value={productInquiry.context.sourceLocale} /> : null}{productInquiry.context.sourcePath ? <InfoItem label="来源页面" value={productInquiry.context.sourcePath} /> : null}</dl></section> : null}

          <section className="rounded-xl border bg-card p-5 shadow-sm"><h2 className="text-base font-semibold">留言内容</h2><p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-muted-foreground">{productInquiry.customerMessage}</p></section>

          <ContactMessageReplyForm id={message.id} toEmail={message.email} defaultSubject={defaultReplySubject} disabled={status === "archived"} emailConfigured={emailConfigured} returnTo={returnTo} />

          <ContactFollowUpNotesPanel contactMessageId={message.id} notes={message.followUpNotes} activities={message.activities} returnTo={returnTo} />

          <section className="rounded-xl border bg-card p-5 shadow-sm">
            <h2 className="text-base font-semibold">回复历史</h2>
            {message.replies.length ? <div className="mt-4 space-y-3">{message.replies.map((reply) => <article key={reply.id} className="rounded-lg border bg-background p-4 text-sm"><div className="grid gap-2 text-muted-foreground sm:grid-cols-2"><p><span className="font-medium text-foreground">回复时间：</span>{formatDateTime(reply.sentAt)}</p><p><span className="font-medium text-foreground">发送者：</span>{reply.senderType === "customer" ? reply.customerUser?.name || reply.customerUser?.email || "客户" : reply.adminUser?.name || reply.adminUser?.email || "管理员"}</p><p className="break-all"><span className="font-medium text-foreground">收件人：</span>{reply.toEmail}</p><p className="break-words"><span className="font-medium text-foreground">主题：</span>{reply.subject}</p></div><p className="mt-3 whitespace-pre-wrap break-words rounded-md bg-muted/30 p-3 leading-6">{reply.body}</p>{reply.senderType === "admin" ? <p className="mt-2 text-xs text-muted-foreground">{reply.sentByEmail && reply.emailSentAt ? `邮件已发送 · ${formatDateTime(reply.emailSentAt)}` : "未标记为邮件送达"}</p> : null}</article>)}</div> : <p className="mt-3 text-sm text-muted-foreground">暂无回复记录</p>}
          </section>

          <details className="rounded-xl border bg-card"><summary className="cursor-pointer px-5 py-4 font-medium">技术与审计信息</summary><dl className="grid gap-4 border-t p-5 sm:grid-cols-2"><InfoItem label="IP 地址" value={message.ipAddress || "未知"} /><InfoItem label="处理人 ID" value={message.handledById || "—"} /><div className="sm:col-span-2"><InfoItem label="User-Agent" value={message.userAgent || "未知"} /></div></dl></details>
        </main>

        <aside className="space-y-5 xl:sticky xl:top-4 xl:self-start">
          <ContactMessageEditor id={message.id} status={status} category={category} priority={priority} adminNote={message.adminNote || ""} returnTo={returnTo} />
          <GuestInquiryQuickContact email={message.email} phone={phone} fullInquiry={fullInquiry} />
        </aside>
      </div>
    </AdminShell>
  );
}
