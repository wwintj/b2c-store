import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { ContactFollowUpNotesPanel } from "@/components/admin/contact-follow-up-notes-panel";
import { ContactMessageEditor } from "@/components/admin/contact-message-editor";
import { ContactMessageReplyForm } from "@/components/admin/contact-message-reply-form";
import { Button } from "@/components/ui/button";
import {
  contactMessagePhone,
  contactCategoryLabels,
  contactPriorityLabels,
  contactStatusLabels,
  getContactMessageById,
  normalizeContactCategory,
  normalizeContactPriority,
  normalizeContactStatus
} from "@/lib/contact";
import { parseProductInquiryMessage } from "@/lib/contact-product-context";
import { prisma } from "@/lib/prisma";
import { getNotificationSettings } from "@/lib/settings/notification-settings";

function isEmailConfigured(settings: Awaited<ReturnType<typeof getNotificationSettings>>) {
  if (!settings.emailEnabled || settings.emailProvider === "disabled") {
    return false;
  }

  if (settings.emailProvider === "gmail_api") {
    return Boolean(
      settings.gmailClientId &&
        settings.gmailClientSecret &&
        settings.gmailRefreshToken &&
        settings.gmailSenderEmail
    );
  }

  return Boolean(settings.smtpHost && settings.smtpPort && settings.smtpUser && settings.smtpPassword);
}

function formatDateTime(value: Date) {
  return new Intl.DateTimeFormat("zh-TW", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).format(value);
}

export default async function AdminContactDetailPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await getContactMessageById(id);

  if (result.migrationPending) {
    return (
      <AdminShell
        title="访客留言详情"
        description="查看访客留言内容、回复记录与处理状态。"
        callbackUrl={`/admin/contact/messages/${id}`}
      >
        <div className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          联络我们数据库迁移尚未完成，请在 VPS 执行 deploy-b2c-store。
        </div>
      </AdminShell>
    );
  }

  if (result.hasError) {
    return (
      <AdminShell
        title="访客留言详情"
        description="查看访客留言内容、回复记录与处理状态。"
        callbackUrl={`/admin/contact/messages/${id}`}
      >
        <div className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          聯絡我們資料讀取失敗，請稍後再試。
        </div>
      </AdminShell>
    );
  }

  const message = result.message;

  if (!message) {
    notFound();
  }

  const normalizedStatus = normalizeContactStatus(message.status);
  const normalizedCategory = normalizeContactCategory(message.category);
  const normalizedPriority = normalizeContactPriority(message.priority);
  const productInquiry = parseProductInquiryMessage(message.message);

  await prisma.contactMessageReply.updateMany({
    where: {
      contactMessageId: message.id,
      senderType: "customer",
      readByAdminAt: null
    },
    data: {
      readByAdminAt: new Date()
    }
  });

  const defaultReplySubject = message.subject
    ? `Re: ${message.subject}`
    : `Re: Contact message from ${message.name}`;
  const notificationSettings = await getNotificationSettings();
  const emailConfigured = isEmailConfigured(notificationSettings);

  return (
    <AdminShell
      title="访客留言详情"
      description="查看访客留言内容、回复记录与处理状态。"
      callbackUrl={`/admin/contact/messages/${id}`}
    >
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <section className="space-y-4">
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full min-w-[680px] text-left text-sm">
              <tbody>
                <tr className="border-b">
                  <th className="w-40 bg-muted/50 px-3 py-2 font-medium">姓名</th>
                  <td className="px-3 py-2">{message.name}</td>
                </tr>
                <tr className="border-b">
                  <th className="bg-muted/50 px-3 py-2 font-medium">公司名稱</th>
                  <td className="px-3 py-2">{message.companyName || "—"}</td>
                </tr>
                <tr className="border-b">
                  <th className="bg-muted/50 px-3 py-2 font-medium">電子郵件</th>
                  <td className="px-3 py-2">{message.email}</td>
                </tr>
                <tr className="border-b">
                  <th className="bg-muted/50 px-3 py-2 font-medium">電話</th>
                  <td className="px-3 py-2">{contactMessagePhone(message) || "—"}</td>
                </tr>
                <tr className="border-b">
                  <th className="bg-muted/50 px-3 py-2 font-medium">主題</th>
                  <td className="px-3 py-2">{message.subject || "—"}</td>
                </tr>
                <tr className="border-b">
                  <th className="bg-muted/50 px-3 py-2 font-medium">來源</th>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap gap-2">
                      <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">
                        联系我们
                      </span>
                      {productInquiry.context ? (
                        <span className="rounded-full bg-blue-100 px-2 py-1 text-xs font-medium text-blue-700">
                          产品咨询
                        </span>
                      ) : null}
                    </div>
                  </td>
                </tr>
                {productInquiry.context ? (
                  <>
                    <tr className="border-b">
                      <th className="bg-muted/50 px-3 py-2 font-medium">咨询产品</th>
                      <td className="px-3 py-2">{productInquiry.context.productTitle}</td>
                    </tr>
                    <tr className="border-b">
                      <th className="bg-muted/50 px-3 py-2 font-medium">产品 Slug</th>
                      <td className="px-3 py-2 break-all">{productInquiry.context.productSlug}</td>
                    </tr>
                  </>
                ) : null}
                <tr className="border-b">
                  <th className="bg-muted/50 px-3 py-2 font-medium">留言狀態</th>
                  <td className="px-3 py-2">{contactStatusLabels[normalizedStatus]}</td>
                </tr>
                <tr className="border-b">
                  <th className="bg-muted/50 px-3 py-2 font-medium">留言分類</th>
                  <td className="px-3 py-2">{contactCategoryLabels[normalizedCategory]}</td>
                </tr>
                <tr className="border-b">
                  <th className="bg-muted/50 px-3 py-2 font-medium">優先級</th>
                  <td className="px-3 py-2">{contactPriorityLabels[normalizedPriority]}</td>
                </tr>
                <tr className="border-b">
                  <th className="bg-muted/50 px-3 py-2 font-medium">處理時間</th>
                  <td className="px-3 py-2">
                    {message.handledAt ? formatDateTime(message.handledAt) : "—"}
                  </td>
                </tr>
                <tr className="border-b">
                  <th className="bg-muted/50 px-3 py-2 font-medium">處理人 ID</th>
                  <td className="px-3 py-2">{message.handledById || "—"}</td>
                </tr>
                <tr className="border-b">
                  <th className="bg-muted/50 px-3 py-2 font-medium">提交時間</th>
                  <td className="px-3 py-2">{formatDateTime(message.createdAt)}</td>
                </tr>
                <tr className="border-b">
                  <th className="bg-muted/50 px-3 py-2 font-medium">IP 位址</th>
                  <td className="px-3 py-2">{message.ipAddress || "未知"}</td>
                </tr>
                <tr>
                  <th className="bg-muted/50 px-3 py-2 font-medium">User-Agent</th>
                  <td className="px-3 py-2 break-all text-muted-foreground">
                    {message.userAgent || "未知"}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="rounded-md border bg-card p-4">
            <h2 className="text-base font-semibold">留言內容</h2>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
              {productInquiry.customerMessage}
            </p>
          </div>

          <ContactFollowUpNotesPanel contactMessageId={message.id} notes={message.followUpNotes} activities={message.activities} />

          <div className="rounded-md border bg-card p-4">
            <h2 className="text-base font-semibold">回复历史</h2>
            {message.replies.length ? (
              <div className="mt-4 space-y-4">
                {message.replies.map((reply) => (
                  <article key={reply.id} className="rounded-md border bg-background p-4 text-sm">
                    <div className="grid gap-2 text-muted-foreground md:grid-cols-2">
                      <p><span className="font-medium text-foreground">回复时间：</span>{formatDateTime(reply.sentAt)}</p>
                      <p>
                        <span className="font-medium text-foreground">发送者：</span>
                        {reply.senderType === "customer"
                          ? reply.customerUser?.name || reply.customerUser?.email || reply.customerUserId || "客户"
                          : reply.adminUser?.name || reply.adminUser?.email || reply.adminUserId || "管理员"}
                      </p>
                      <p><span className="font-medium text-foreground">收件人：</span>{reply.toEmail}</p>
                      <p><span className="font-medium text-foreground">主题：</span>{reply.subject}</p>
                    </div>
                    <p className="mt-3 whitespace-pre-wrap rounded-md bg-muted/30 p-3 leading-6">
                      {reply.body}
                    </p>
                  </article>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">暂无回复记录</p>
            )}
          </div>
        </section>

        <aside className="space-y-4">
          <ContactMessageReplyForm
            id={message.id}
            toEmail={message.email}
            defaultSubject={defaultReplySubject}
            disabled={normalizedStatus === "archived"}
            emailConfigured={emailConfigured}
            linkedCustomer={Boolean(message.user)}
          />

          <ContactMessageEditor
            id={message.id}
            status={normalizedStatus}
            category={normalizedCategory}
            priority={normalizedPriority}
            adminNote={message.adminNote || ""}
          />

          <Button asChild variant="outline" className="w-full">
            <Link href="/admin/contact/messages">返回访客留言</Link>
          </Button>
        </aside>
      </div>
    </AdminShell>
  );
}
