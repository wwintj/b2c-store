import "server-only";

import {
  contactPriorityLabels,
  contactStatusLabels,
  normalizeContactPriority,
  normalizeContactStatus
} from "@/lib/contact";
import { parseProductInquiryNotificationContext } from "@/lib/contact-product-context";
import { adminUrl, notifyAdmin, type NotificationChannelResult } from "@/lib/notifications";
import { resolveLeadNotificationRule } from "@/lib/notifications/lead-notification-routing";
import {
  getLeadNotificationSettings,
  type LeadNotificationEventKey
} from "@/lib/settings/lead-notification-settings";

export type LeadNotificationEvent = LeadNotificationEventKey;

type LeadNotificationPayload = {
  id?: string;
  adminPath?: string | null;
  notificationKind?: "customer_ticket" | "customer_ticket_reply";
  category?: string | null;
  name?: string | null;
  companyName?: string | null;
  email?: string | null;
  phone?: string | null;
  subject?: string | null;
  message?: string | null;
  contextMessage?: string | null;
  actorName?: string | null;
  fromStatus?: string | null;
  toStatus?: string | null;
  fromPriority?: string | null;
  toPriority?: string | null;
  batch?: {
    count: number;
    samples: {
      name?: string | null;
      email?: string | null;
      fromStatus?: string | null;
    }[];
    remainingCount: number;
  };
};

export type LeadNotificationResult = {
  sent: boolean;
  skipped: boolean;
  failed: boolean;
  reason?: string;
  attempted?: boolean;
  channels?: NotificationChannelResult[];
};

function valueOrDash(value: string | null | undefined) {
  return value?.trim() || "-";
}

function truncateText(value: string | null | undefined, maxLength = 300) {
  const text = value?.trim().replace(/\s+/g, " ") || "";
  return text.length > maxLength ? `${text.slice(0, maxLength)}...` : text;
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function statusLabel(value: string | null | undefined) {
  return contactStatusLabels[normalizeContactStatus(value)] || valueOrDash(value);
}

function priorityLabel(value: string | null | undefined) {
  return contactPriorityLabels[normalizeContactPriority(value)] || valueOrDash(value);
}

function leadAdminUrl(id: string) {
  try {
    return adminUrl(`/admin/contact/messages/${id}`);
  } catch {
    return `/admin/contact/messages/${id}`;
  }
}

function leadListUrl() {
  try {
    return adminUrl("/admin/contact/messages");
  } catch {
    return "/admin/contact/messages";
  }
}

function leadLink(payload: LeadNotificationPayload) {
  const path = payload.adminPath?.trim();
  if (!path) return payload.id ? leadAdminUrl(payload.id) : leadListUrl();

  try {
    return adminUrl(path);
  } catch {
    return path;
  }
}

function batchSampleLines(
  samples: NonNullable<LeadNotificationPayload["batch"]>["samples"],
  formatter: (sample: NonNullable<LeadNotificationPayload["batch"]>["samples"][number], index: number) => string
) {
  return samples.slice(0, 5).map((sample, index) => formatter(sample, index));
}

function batchRemainingLine(remainingCount: number) {
  return remainingCount > 0 ? `还有 ${remainingCount} 条未展示。` : "";
}

function productContextLines(productTitle: string | undefined, productSlug: string | undefined) {
  return [
    productTitle ? `产品：${productTitle}` : "",
    productSlug ? `Slug：${productSlug}` : ""
  ].filter(Boolean);
}

function sourceContextLines(sourceLocaleLabel: string | undefined, sourcePath: string | undefined) {
  return [
    sourceLocaleLabel ? `语言版本：${sourceLocaleLabel}` : "",
    sourcePath ? `来源页面：${sourcePath}` : ""
  ].filter(Boolean);
}

function buildLeadNotification(event: LeadNotificationEvent, payload: LeadNotificationPayload) {
  const link = leadLink(payload);
  const actor = valueOrDash(payload.actorName || "管理员");
  const inquiryContext = parseProductInquiryNotificationContext(payload.contextMessage || payload.message || "");
  const hasStructuredContext = inquiryContext.isProductInquiry || Boolean(inquiryContext.sourceLocale || inquiryContext.sourcePath);
  const messageSource = (event === "new_message" || event === "message_deleted") && hasStructuredContext
    ? inquiryContext.customerMessage
    : payload.message;
  const messageExcerpt = truncateText(messageSource);
  const productLines = inquiryContext.isProductInquiry
    ? productContextLines(inquiryContext.productTitle, inquiryContext.productSlug)
    : [];
  const sourceLines = sourceContextLines(inquiryContext.sourceLocaleLabel, inquiryContext.sourcePath);
  const productBlock = productLines.length ? [...productLines, ""] : [];
  const sourceBlock = sourceLines.length ? [...sourceLines, ""] : [];

  if (event === "new_message") {
    if (payload.notificationKind === "customer_ticket" || payload.notificationKind === "customer_ticket_reply") {
      const subject = payload.notificationKind === "customer_ticket_reply"
        ? "客户回复了工单"
        : "新客户工单";
      const lines = [
        subject,
        "",
        `客户：${valueOrDash(payload.name)}`,
        `邮箱：${valueOrDash(payload.email)}`,
        payload.category ? `分类：${payload.category}` : "",
        payload.subject ? `主题：${payload.subject}` : "",
        "",
        payload.notificationKind === "customer_ticket_reply" ? "客户回复：" : "工单内容：",
        messageExcerpt || "-",
        "",
        "后台查看：",
        link
      ].filter(Boolean);

      return { subject, text: lines.join("\n") };
    }

    const subject = inquiryContext.isProductInquiry
      ? `新的产品咨询${inquiryContext.productTitle ? `：${inquiryContext.productTitle}` : ""}`
      : "新访客留言";
    const lines = [
      subject,
      "",
      ...sourceBlock,
      ...productBlock,
      `姓名：${valueOrDash(payload.name)}`,
      `公司：${valueOrDash(payload.companyName)}`,
      `邮箱：${valueOrDash(payload.email)}`,
      `电话：${valueOrDash(payload.phone)}`,
      payload.subject ? `主题：${payload.subject}` : "",
      "",
      "留言：",
      messageExcerpt || "-",
      "",
      "后台查看：",
      link
    ].filter(Boolean);

    return { subject, text: lines.join("\n") };
  }

  if (event === "high_priority") {
    const subject = "高优先级询盘";
    const lines = [
      subject,
      "",
      ...sourceBlock,
      ...productBlock,
      `客户：${valueOrDash(payload.name)}`,
      `邮箱：${valueOrDash(payload.email)}`,
      `优先级：${priorityLabel(payload.fromPriority)} → 高`,
      `操作人：${actor}`,
      "",
      "后台查看：",
      link
    ];

    return { subject, text: lines.join("\n") };
  }

  if (event === "status_changed") {
    if (payload.batch) {
      const subject = "批量更新询盘状态";
      const lines = [
        subject,
        "",
        `数量：${payload.batch.count} 条`,
        `操作人：${actor}`,
        "",
        "部分记录：",
        ...batchSampleLines(
          payload.batch.samples,
          (sample, index) =>
            `${index + 1}. ${valueOrDash(sample.name)} / ${valueOrDash(sample.email)} / ${statusLabel(sample.fromStatus)} → ${statusLabel(payload.toStatus)}`
        ),
        batchRemainingLine(payload.batch.remainingCount),
        "",
        "后台查看：",
        link
      ].filter(Boolean);

      return { subject, text: lines.join("\n") };
    }

    const subject = "询盘状态已更新";
    const lines = [
      subject,
      "",
      ...sourceBlock,
      ...productBlock,
      `客户：${valueOrDash(payload.name)}`,
      `邮箱：${valueOrDash(payload.email)}`,
      `状态：${statusLabel(payload.fromStatus)} → ${statusLabel(payload.toStatus)}`,
      `操作人：${actor}`,
      "",
      "后台查看：",
      link
    ];

    return { subject, text: lines.join("\n") };
  }

  if (event === "priority_changed") {
    const subject = "询盘优先级已更新";
    const lines = [
      subject,
      "",
      ...sourceBlock,
      ...productBlock,
      `客户：${valueOrDash(payload.name)}`,
      `邮箱：${valueOrDash(payload.email)}`,
      `优先级：${priorityLabel(payload.fromPriority)} → ${priorityLabel(payload.toPriority)}`,
      `操作人：${actor}`,
      "",
      "后台查看：",
      link
    ];

    return { subject, text: lines.join("\n") };
  }

  if (event === "follow_up_note_created") {
    const subject = "新增询盘跟进记录";
    const lines = [
      subject,
      "",
      ...sourceBlock,
      ...productBlock,
      `客户：${valueOrDash(payload.name)}`,
      `邮箱：${valueOrDash(payload.email)}`,
      `操作人：${actor}`,
      "",
      "跟进内容：",
      messageExcerpt || "-",
      "",
      "后台查看：",
      link
    ];

    return { subject, text: lines.join("\n") };
  }

  if (event === "follow_up_note_updated") {
    const subject = "询盘跟进记录已编辑";
    const lines = [
      subject,
      "",
      ...sourceBlock,
      ...productBlock,
      `客户：${valueOrDash(payload.name)}`,
      `邮箱：${valueOrDash(payload.email)}`,
      `操作人：${actor}`,
      "",
      "最新内容：",
      messageExcerpt || "-",
      "",
      "后台查看：",
      link
    ];

    return { subject, text: lines.join("\n") };
  }

  if (event === "follow_up_note_deleted") {
    const subject = "询盘跟进记录已删除";
    const lines = [
      subject,
      "",
      ...sourceBlock,
      ...productBlock,
      `客户：${valueOrDash(payload.name)}`,
      `邮箱：${valueOrDash(payload.email)}`,
      `操作人：${actor}`,
      "",
      "已删除内容：",
      messageExcerpt || "-",
      "",
      "后台查看：",
      link
    ];

    return { subject, text: lines.join("\n") };
  }

  if (event === "message_deleted") {
    if (payload.batch) {
      const subject = "批量删除访客留言";
      const lines = [
        subject,
        "",
        `数量：${payload.batch.count} 条`,
        `操作人：${actor}`,
        "",
        "部分记录：",
        ...batchSampleLines(
          payload.batch.samples,
          (sample, index) => `${index + 1}. ${valueOrDash(sample.name)} / ${valueOrDash(sample.email)}`
        ),
        batchRemainingLine(payload.batch.remainingCount),
        "",
        "后台查看：",
        link
      ].filter(Boolean);

      return { subject, text: lines.join("\n") };
    }

    const subject = "访客留言已删除";
    const lines = [
      subject,
      "",
      ...sourceBlock,
      ...productBlock,
      `客户：${valueOrDash(payload.name)}`,
      `邮箱：${valueOrDash(payload.email)}`,
      `操作人：${actor}`,
      payload.subject ? `主题：${payload.subject}` : "",
      "",
      "留言摘要：",
      messageExcerpt || "-",
      "",
      "后台查看：",
      link
    ].filter(Boolean);

    return { subject, text: lines.join("\n") };
  }

  if (event === "marked_spam") {
    if (payload.batch) {
      const subject = "批量标记垃圾信息";
      const lines = [
        subject,
        "",
        `数量：${payload.batch.count} 条`,
        `操作人：${actor}`,
        "",
        "部分记录：",
        ...batchSampleLines(
          payload.batch.samples,
          (sample, index) =>
            `${index + 1}. ${valueOrDash(sample.name)} / ${valueOrDash(sample.email)} / ${statusLabel(sample.fromStatus)} → 垃圾信息`
        ),
        batchRemainingLine(payload.batch.remainingCount),
        "",
        "后台查看：",
        link
      ].filter(Boolean);

      return { subject, text: lines.join("\n") };
    }

    const subject = "询盘已标记为垃圾信息";
    const lines = [
      subject,
      "",
      ...sourceBlock,
      ...productBlock,
      `客户：${valueOrDash(payload.name)}`,
      `邮箱：${valueOrDash(payload.email)}`,
      `状态：${statusLabel(payload.fromStatus)} → 垃圾信息`,
      `操作人：${actor}`,
      "",
      "后台查看：",
      link
    ];

    return { subject, text: lines.join("\n") };
  }

  const subject = "询盘通知";
  return {
    subject,
    text: [subject, "", `客户：${valueOrDash(payload.name)}`, `后台查看：${link}`].join("\n")
  };
}

function textToHtml(text: string) {
  return `<div style="font-family:Arial,sans-serif;line-height:1.6;white-space:pre-wrap">${escapeHtml(text)}</div>`;
}

export async function sendLeadNotificationIfEnabled(
  event: LeadNotificationEvent,
  payload: LeadNotificationPayload
): Promise<LeadNotificationResult> {
  try {
    const settings = await getLeadNotificationSettings();

    if (!settings.enabled) {
      return { sent: false, skipped: true, failed: false, reason: "lead_notifications_disabled", attempted: false, channels: [] };
    }

    const rule = resolveLeadNotificationRule(event, payload.notificationKind);
    if (!settings.events[rule]) {
      return { sent: false, skipped: true, failed: false, reason: "event_disabled", attempted: false, channels: [] };
    }

    const notification = buildLeadNotification(event, payload);
    const result = await notifyAdmin("new_contact_message", {
      subject: notification.subject,
      text: notification.text,
      html: textToHtml(notification.text)
    });
    const failed = result.results.filter((item) => item.status === "failed");
    const sent = result.results.some((item) => item.status === "sent");

    if (failed.length && !sent) {
      console.warn(
        "[lead-notification] failed",
        failed.map((item) => `${item.channel}:${item.error || "failed"}`).join(", ")
      );
      return { sent: false, skipped: false, failed: true, reason: "send_failed", attempted: result.attempted, channels: result.results };
    }

    if (!sent) {
      return { sent: false, skipped: true, failed: false, reason: "notification_channel_skipped", attempted: result.attempted, channels: result.results };
    }

    return { sent: true, skipped: false, failed: false, attempted: result.attempted, channels: result.results };
  } catch (error) {
    console.warn("[lead-notification] failed", error);
    return {
      sent: false,
      skipped: false,
      failed: true,
      reason: "send_failed",
      attempted: true,
      channels: [
        {
          channel: "telegram",
          status: "failed",
          error: "send_failed"
        }
      ]
    };
  }
}
