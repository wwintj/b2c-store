"use server";

import { revalidatePath } from "next/cache";

import { writeAuditLog } from "@/lib/admin/audit-log";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { safeCustomerTicketReturnTo } from "@/lib/admin/customer-tickets-ui";
import { sendConfiguredEmail } from "@/lib/notifications";
import { getNotificationSettings } from "@/lib/settings/notification-settings";
import { getSiteSettings } from "@/lib/settings/site-settings";
import {
  contactMessageCategories,
  contactMessagePriorities,
  contactMessageStatuses,
  normalizeContactCategory,
  normalizeContactPriority,
  normalizeContactStatus,
} from "@/lib/contact";
import { prisma } from "@/lib/prisma";

type CustomerTicketActionResult = {
  ok: boolean;
  message: string;
  warning?: string;
};

const statusLabels: Record<string, string> = {
  new: "新工单",
  read: "已读",
  in_progress: "处理中",
  resolved: "已解决",
  archived: "已关闭",
  spam: "垃圾信息",
};

const priorityLabels: Record<string, string> = {
  low: "低",
  normal: "普通",
  high: "高",
  urgent: "紧急",
};

function getRequiredString(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function normalizeIds(formData: FormData) {
  return Array.from(
    new Set(
      formData
        .getAll("ids")
        .map((value) => String(value).trim())
        .filter(Boolean),
    ),
  ).slice(0, 100);
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isEmailDeliveryConfigured(settings: Awaited<ReturnType<typeof getNotificationSettings>>) {
  if (!settings.emailEnabled || settings.emailProvider === "disabled") return false;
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

function revalidateCustomerTicketPaths(ticketId?: string) {
  revalidatePath("/admin");
  revalidatePath("/admin/customers/tickets");
  if (ticketId) {
    revalidatePath(`/admin/customers/tickets/${ticketId}`);
  }
  revalidatePath("/[locale]/account/messages", "page");
  if (ticketId) {
    revalidatePath(`/[locale]/account/messages/${ticketId}`, "page");
  }
}

async function getCustomerTicket(ticketId: string) {
  return prisma.contactMessage.findFirst({
    where: { id: ticketId, userId: { not: null } },
    include: {
      user: { select: { id: true, name: true, email: true } },
    },
  });
}

export async function updateCustomerTicketFields(
  _previousState: CustomerTicketActionResult | null,
  formData: FormData,
): Promise<CustomerTicketActionResult> {
  const returnTo = safeCustomerTicketReturnTo(formData.get("returnTo"));
  const admin = await requireSuperAdmin(returnTo);
  const ticketId = getRequiredString(formData, "ticketId");
  const ticket = await getCustomerTicket(ticketId);

  if (!ticket) {
    return { ok: false, message: "客户工单不存在或已被移除。" };
  }

  const rawStatus = getRequiredString(formData, "status");
  const rawCategory = getRequiredString(formData, "category");
  const rawPriority = getRequiredString(formData, "priority");
  const status = contactMessageStatuses.includes(rawStatus as (typeof contactMessageStatuses)[number])
    ? normalizeContactStatus(rawStatus)
    : ticket.status;
  const category = contactMessageCategories.includes(rawCategory as (typeof contactMessageCategories)[number])
    ? normalizeContactCategory(rawCategory)
    : ticket.category;
  const priority = contactMessagePriorities.includes(rawPriority as (typeof contactMessagePriorities)[number])
    ? normalizeContactPriority(rawPriority)
    : ticket.priority;
  const now = new Date();
  const activities: Array<{
    contactMessageId: string;
    actorUserId: string;
    actorName: string;
    type: string;
    title: string;
    description: string;
    fromValue: string | null;
    toValue: string | null;
    metadata: { source: string };
  }> = [];

  if (status !== ticket.status) {
    activities.push({
      contactMessageId: ticket.id,
      actorUserId: admin.user.id,
      actorName: admin.user.name || admin.user.email || "管理员",
      type: "status_changed",
      title: "状态已更新",
      description: `状态从“${statusLabels[ticket.status] ?? ticket.status}”改为“${statusLabels[status] ?? status}”`,
      fromValue: ticket.status,
      toValue: status,
      metadata: { source: "customer_ticket_admin" },
    });
  }
  if (priority !== ticket.priority) {
    activities.push({
      contactMessageId: ticket.id,
      actorUserId: admin.user.id,
      actorName: admin.user.name || admin.user.email || "管理员",
      type: "priority_changed",
      title: "优先级已更新",
      description: `优先级从“${priorityLabels[ticket.priority] ?? ticket.priority}”改为“${priorityLabels[priority] ?? priority}”`,
      fromValue: ticket.priority,
      toValue: priority,
      metadata: { source: "customer_ticket_admin" },
    });
  }
  if (category !== ticket.category) {
    activities.push({
      contactMessageId: ticket.id,
      actorUserId: admin.user.id,
      actorName: admin.user.name || admin.user.email || "管理员",
      type: "category_changed",
      title: "分类已更新",
      description: "客户工单分类已更新",
      fromValue: ticket.category,
      toValue: category,
      metadata: { source: "customer_ticket_admin" },
    });
  }

  await prisma.$transaction(async (tx) => {
    const updated = await tx.contactMessage.updateMany({
      where: { id: ticket.id, userId: { not: null } },
      data: {
        status,
        category,
        priority,
        handledAt: status === "new" || status === "read" ? null : now,
        handledById: status === "new" || status === "read" ? null : admin.user.id,
      },
    });
    if (updated.count !== 1) {
      throw new Error("Customer ticket scope changed while updating fields.");
    }
    if (activities.length > 0) {
      await tx.contactMessageActivity.createMany({ data: activities });
    }
  });

  await writeAuditLog({
    action: "update_customer_ticket",
    entityType: "contact_message",
    entityId: ticket.id,
    metadata: {
      oldStatus: ticket.status,
      newStatus: status,
      oldCategory: ticket.category,
      newCategory: category,
      oldPriority: ticket.priority,
      newPriority: priority,
    },
  });
  revalidateCustomerTicketPaths(ticket.id);
  return { ok: true, message: "客户工单已更新。" };
}

export async function updateCustomerTicketAdminNote(
  _previousState: CustomerTicketActionResult | null,
  formData: FormData,
): Promise<CustomerTicketActionResult> {
  const returnTo = safeCustomerTicketReturnTo(formData.get("returnTo"));
  const admin = await requireSuperAdmin(returnTo);
  const ticketId = getRequiredString(formData, "ticketId");
  const adminNote = String(formData.get("adminNote") ?? "").trim();

  if (adminNote.length > 10_000) {
    return { ok: false, message: "内部备注不能超过 10000 个字符。" };
  }

  const ticket = await getCustomerTicket(ticketId);
  if (!ticket) {
    return { ok: false, message: "客户工单不存在或已被移除。" };
  }

  await prisma.$transaction(async (tx) => {
    const updated = await tx.contactMessage.updateMany({
      where: { id: ticket.id, userId: { not: null } },
      data: { adminNote: adminNote || null },
    });
    if (updated.count !== 1) {
      throw new Error("Customer ticket scope changed while updating note.");
    }
    await tx.contactMessageActivity.create({
      data: {
        contactMessageId: ticket.id,
        actorUserId: admin.user.id,
        actorName: admin.user.name || admin.user.email || "管理员",
        type: "admin_note_updated",
        title: "内部备注已更新",
        description: adminNote ? "管理员保存了内部备注" : "管理员清空了内部备注",
        fromValue: ticket.adminNote ? "present" : "empty",
        toValue: adminNote ? "present" : "empty",
        metadata: { source: "customer_ticket_admin" },
      },
    });
  });

  await writeAuditLog({
    action: "update_customer_ticket_note",
    entityType: "contact_message",
    entityId: ticket.id,
    metadata: { oldValuePresent: Boolean(ticket.adminNote), newValuePresent: Boolean(adminNote) },
  });
  revalidateCustomerTicketPaths(ticket.id);
  return { ok: true, message: "内部备注已保存。" };
}

export async function bulkUpdateCustomerTickets(
  _previousState: CustomerTicketActionResult | null,
  formData: FormData,
): Promise<CustomerTicketActionResult> {
  const returnTo = safeCustomerTicketReturnTo(formData.get("returnTo"));
  const admin = await requireSuperAdmin(returnTo);
  const ids = normalizeIds(formData);
  const action = getRequiredString(formData, "action");

  if (ids.length === 0) {
    return { ok: false, message: "请至少选择一条客户工单。" };
  }
  if (action === "delete") {
    return { ok: false, message: "当前不支持永久删除客户工单，请使用“已关闭”状态。" };
  }
  const allowedStatuses = ["new", "read", "in_progress", "resolved", "archived"] as const;
  if (!allowedStatuses.includes(action as (typeof allowedStatuses)[number])) {
    return { ok: false, message: "批量操作无效。" };
  }

  const status = action as (typeof allowedStatuses)[number];
  const tickets = await prisma.contactMessage.findMany({
    where: { id: { in: ids }, userId: { not: null } },
    select: { id: true, status: true },
  });
  if (tickets.length === 0) {
    return { ok: false, message: "没有找到可更新的客户工单。" };
  }

  const scopedIds = tickets.map((ticket) => ticket.id);
  const now = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.contactMessage.updateMany({
      where: { id: { in: scopedIds }, userId: { not: null } },
      data: {
        status,
        handledAt: status === "new" || status === "read" ? null : now,
        handledById: status === "new" || status === "read" ? null : admin.user.id,
      },
    });
    if (action === "read") {
      await tx.contactMessageReply.updateMany({
        where: {
          contactMessageId: { in: scopedIds },
          contactMessage: { userId: { not: null } },
          senderType: "customer",
          isInternal: false,
          readByAdminAt: null,
        },
        data: { readByAdminAt: now, readAt: now },
      });
    }
    const activityData = tickets
      .filter((ticket) => ticket.status !== status)
      .map((ticket) => ({
          contactMessageId: ticket.id,
          actorUserId: admin.user.id,
          actorName: admin.user.name || admin.user.email || "管理员",
          type: "status_changed",
          title: "状态已更新",
          description: `状态从“${statusLabels[ticket.status] ?? ticket.status}”改为“${statusLabels[status] ?? status}”`,
          fromValue: ticket.status,
          toValue: status,
          metadata: { source: "customer_ticket_bulk" },
        }));
    if (activityData.length > 0) {
      await tx.contactMessageActivity.createMany({ data: activityData });
    }
  });

  await writeAuditLog({
    action: "bulk_update_customer_tickets",
    entityType: "contact_message",
    entityId: "batch",
    metadata: {
      count: scopedIds.length,
      ids: scopedIds,
      status,
      customerRepliesMarkedRead: action === "read",
    },
  });
  revalidateCustomerTicketPaths();
  return {
    ok: true,
    message: action === "read"
      ? `已将 ${scopedIds.length} 条客户工单及其客户新回复标记为已读。`
      : `已将 ${scopedIds.length} 条客户工单标记为${statusLabels[status] ?? status}。`,
  };
}

export async function replyCustomerTicket(
  _previousState: CustomerTicketActionResult | null,
  formData: FormData,
): Promise<CustomerTicketActionResult> {
  const returnTo = safeCustomerTicketReturnTo(formData.get("returnTo"));
  const admin = await requireSuperAdmin(returnTo);
  const ticketId = getRequiredString(formData, "ticketId");
  const body = String(formData.get("body") ?? "").trim();
  const requestedStatus = getRequiredString(formData, "nextStatus");
  const nextStatus = requestedStatus === "resolved" ? "resolved" : "in_progress";

  if (!body) {
    return { ok: false, message: "回复内容不能为空。" };
  }
  if (body.length > 10_000) {
    return { ok: false, message: "回复内容不能超过 10000 个字符。" };
  }

  const ticket = await getCustomerTicket(ticketId);
  if (!ticket) {
    return { ok: false, message: "客户工单不存在或已被移除。" };
  }
  if (ticket.status === "archived" || ticket.status === "spam") {
    return { ok: false, message: "已关闭工单不能直接回复，请先恢复工单。" };
  }

  const sentAt = new Date();
  const recipientEmail = ticket.email.trim().toLowerCase();
  const subject = `Re: ${(ticket.subject || "Customer support ticket").replace(/[\r\n]+/g, " ").trim()}`.slice(0, 180);
  const reply = await prisma.$transaction(async (tx) => {
    const updated = await tx.contactMessage.updateMany({
      where: { id: ticket.id, userId: { not: null } },
      data: {
        status: nextStatus,
        handledAt: sentAt,
        handledById: admin.user.id,
      },
    });
    if (updated.count !== 1) {
      throw new Error("Customer ticket scope changed while replying.");
    }

    const createdReply = await tx.contactMessageReply.create({
      data: {
        contactMessageId: ticket.id,
        adminUserId: admin.user.id,
        toUserId: ticket.userId,
        senderType: "admin",
        toEmail: recipientEmail,
        subject,
        body,
        isInternal: false,
        sentByEmail: false,
        readByAdminAt: sentAt,
        readByCustomerAt: null,
        readAt: null,
        sentAt,
      },
    });
    await tx.contactMessageActivity.createMany({
      data: [
        {
          contactMessageId: ticket.id,
          actorUserId: admin.user.id,
          actorName: admin.user.name || admin.user.email || "管理员",
          type: "reply_sent",
          title: "站内回复已发送",
          description: `已向 ${recipientEmail || "客户账户"} 发送站内回复`,
          fromValue: ticket.status,
          toValue: nextStatus,
          metadata: { source: "customer_ticket_admin", delivery: "site" },
        },
        ...(ticket.status !== nextStatus
          ? [
              {
                contactMessageId: ticket.id,
                actorUserId: admin.user.id,
                actorName: admin.user.name || admin.user.email || "管理员",
                type: "status_changed",
                title: "状态已更新",
                description: `状态从“${statusLabels[ticket.status] ?? ticket.status}”改为“${statusLabels[nextStatus]}”`,
                fromValue: ticket.status,
                toValue: nextStatus,
                metadata: { source: "customer_ticket_reply" },
              },
            ]
          : []),
      ],
    });
    return createdReply;
  });

  await writeAuditLog({
    action: "reply_customer_ticket",
    entityType: "contact_message",
    entityId: ticket.id,
    metadata: {
      replyId: reply.id,
      toEmail: recipientEmail,
      oldStatus: ticket.status,
      newStatus: nextStatus,
      delivery: "site",
    },
  });
  revalidateCustomerTicketPaths(ticket.id);

  const notificationSettings = await getNotificationSettings();
  if (!isValidEmail(recipientEmail)) {
    return {
      ok: true,
      message: "回复已保存到客户账户。",
      warning: "客户邮箱无效，本次未发送邮件通知。",
    };
  }
  if (!isEmailDeliveryConfigured(notificationSettings)) {
    return {
      ok: true,
      message: "回复已保存到客户账户。",
      warning: "当前未配置邮件通知。",
    };
  }

  const siteName = (await getSiteSettings()).frontendSiteName;
  const customerName = ticket.user?.name || ticket.name || "Customer";
  const emailResult = await sendConfiguredEmail(notificationSettings, {
    to: recipientEmail,
    subject,
    text: `Hello ${customerName},\n\n${body}\n\n---\nThis message is a reply to your customer support ticket on ${siteName}.\nTicket reference: #${ticket.id}`,
    html: `<p>Hello ${escapeHtml(customerName)},</p><div style="white-space:pre-wrap">${escapeHtml(body)}</div><hr><p>This message is a reply to your customer support ticket on ${escapeHtml(siteName)}.<br>Ticket reference: #${escapeHtml(ticket.id)}</p>`,
  }).catch(() => ({ ok: false as const, error: "send_failed" }));

  if (!emailResult.ok) {
    await writeAuditLog({
      action: "customer_ticket_reply_email_failed",
      entityType: "contact_message_reply",
      entityId: reply.id,
      metadata: { contactMessageId: ticket.id, toEmail: recipientEmail },
    });
    return {
      ok: true,
      message: "回复已保存到客户账户，但邮件通知发送失败。",
    };
  }

  await prisma.contactMessageReply.updateMany({
    where: {
      id: reply.id,
      contactMessage: { userId: { not: null } },
    },
    data: { sentByEmail: true, emailSentAt: new Date() },
  });
  await writeAuditLog({
    action: "customer_ticket_reply_email_sent",
    entityType: "contact_message_reply",
    entityId: reply.id,
    metadata: { contactMessageId: ticket.id, toEmail: recipientEmail },
  });
  revalidateCustomerTicketPaths(ticket.id);
  return { ok: true, message: "回复已保存到客户账户，并已发送邮件通知。" };
}

export async function markCustomerTicketRepliesRead(formData: FormData) {
  const ticketId = getRequiredString(formData, "ticketId");
  const returnTo = safeCustomerTicketReturnTo(formData.get("returnTo"));
  await requireSuperAdmin(returnTo);
  const now = new Date();

  await prisma.contactMessageReply.updateMany({
    where: {
      contactMessageId: ticketId,
      contactMessage: { userId: { not: null } },
      senderType: "customer",
      adminUserId: null,
      isInternal: false,
      readByAdminAt: null,
    },
    data: { readByAdminAt: now, readAt: now },
  });
  revalidateCustomerTicketPaths(ticketId);
}
