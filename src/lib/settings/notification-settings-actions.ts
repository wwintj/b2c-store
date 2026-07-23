"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { sendConfiguredEmail, sendTelegramMessage } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import {
  getNotificationSettings,
  type EmailProvider,
  type NotificationSettings
} from "@/lib/settings/notification-settings";
import {
  getLeadNotificationSettings,
  leadNotificationEventKeys,
  leadNotificationSettingsKey,
  saveLeadNotificationSettingsValue
} from "@/lib/settings/lead-notification-settings";
import { canEncryptSecrets, encryptSecret } from "@/lib/security/secret-crypto";
import {
  buildNotificationAuditSummary,
  getChannelEnablementError,
  parseAdminNotificationEmails,
  resolveEmailProviderAfterChannelSave
} from "@/lib/settings/notification-health";
import {
  sendLeadNotificationIfEnabled,
  type LeadNotificationEvent
} from "@/lib/notifications/lead-notifications";
import type { NotificationChannelResult } from "@/lib/notifications";

function readString(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function readBoolean(formData: FormData, key: string) {
  return readString(formData.get(key)) === "true";
}

function isLikelyTelegramBotToken(value: string) {
  return !value || /^\d+:[A-Za-z0-9_-]+$/.test(value);
}

function isLikelyTelegramChatId(value: string) {
  return !value || /^-?\d+$|^@[A-Za-z0-9_]{5,}$/.test(value);
}

function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function parseEmailList(value: string) {
  return parseAdminNotificationEmails(value);
}

function finalSecret(newValue: string, currentValue: string, clear: boolean) {
  if (clear) return "";
  if (isMaskedSecretInput(newValue)) return currentValue;
  return newValue || currentValue;
}

function encryptedOrEmpty(value: string) {
  return value ? encryptSecret(value) : "";
}

function isMaskedSecretInput(value: string) {
  return /^[•*]+$/.test(value.trim());
}

function needsEncryption(settings: NotificationSettings) {
  return Boolean(
    settings.telegramBotToken ||
      settings.smtpPassword ||
      settings.gmailClientSecret ||
      settings.gmailRefreshToken
  );
}

function serializeSettings(settings: NotificationSettings) {
  return {
    ...settings,
    telegramBotToken: encryptedOrEmpty(settings.telegramBotToken),
    smtpPassword: encryptedOrEmpty(settings.smtpPassword),
    gmailClientSecret: encryptedOrEmpty(settings.gmailClientSecret),
    gmailRefreshToken: encryptedOrEmpty(settings.gmailRefreshToken)
  };
}

async function saveSettings(settings: NotificationSettings, action = "update_notification_settings") {
  if (needsEncryption(settings) && !canEncryptSecrets()) {
    return { ok: false, error: "missing_crypto_secret" };
  }

  await prisma.systemSetting.upsert({
    where: { key: "notification_settings" },
    update: {
      value: serializeSettings(settings),
      description: "Controls admin email and Telegram notification channels."
    },
    create: {
      key: "notification_settings",
      value: serializeSettings(settings),
      description: "Controls admin email and Telegram notification channels."
    }
  });

  revalidatePath("/admin/notifications");
  revalidatePath("/admin/notifications/telegram");
  revalidatePath("/admin/notifications/smtp");
  revalidatePath("/admin/notifications/gmail");
  revalidatePath("/admin/notifications/events");
  revalidatePath("/admin/notifications/leads");

  await writeAuditLog({
    action,
    entityType: "settings",
    entityId: "notification_settings",
    entityLabel: "通知设置",
    after: buildNotificationAuditSummary(settings)
  });

  return { ok: true };
}

function telegramTestErrorMessage(error: string | undefined) {
  if (!error || error === "send_failed") {
    return "测试通知发送失败，请检查 Bot Token 和 Chat ID。";
  }

  if (error === "missing_config") {
    return "请先保存 Telegram Bot Token 和 Chat ID。";
  }

  if (error === "telegram_timeout") {
    return "Telegram 连接超时，请稍后重试或检查 VPS 是否能连接 Telegram。";
  }

  return error;
}

function emailProviderSettings(
  settings: NotificationSettings,
  provider: EmailProvider
): NotificationSettings {
  return {
    ...settings,
    emailEnabled: true,
    emailProvider: provider
  };
}

function testNotificationText(
  channel: "telegram" | "smtp" | "gmail",
  siteName: string
) {
  const now = new Date().toISOString();
  const channelLabel = channel === "telegram" ? "Telegram" : channel === "smtp" ? "SMTP" : "Gmail API";
  return [
    `${siteName} 测试通知`,
    "",
    `这是一条来自网站通知设置的 ${channelLabel} 测试消息。`,
    `发送时间：${now}`
  ].join("\n");
}

function testEmailSubject(siteName: string) {
  return `${siteName} test notification`;
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function testEmailHtml(message: string) {
  return `<div style="font-family:Arial,sans-serif;line-height:1.6"><p>${escapeHtml(message).replace(/\n/g, "<br />")}</p><p>If you received this message, your notification channel is working.</p></div>`;
}

const diagnosticLeadEvents = [
  "new_message",
  "product_inquiry",
  "customer_ticket",
  "customer_ticket_reply",
  "high_priority",
  "status_changed"
] as const;

type DiagnosticLeadEvent = (typeof diagnosticLeadEvents)[number];

function isDiagnosticLeadEvent(value: string): value is DiagnosticLeadEvent {
  return diagnosticLeadEvents.includes(value as DiagnosticLeadEvent);
}

function sanitizeDiagnosticReason(value: string | undefined) {
  if (!value) return undefined;
  return value
    .replace(/mysql:\/\/[^\s]+/gi, "[redacted database url]")
    .replace(/\/\/[^:@\s]+:[^@\s]+@/g, "//[redacted]@")
    .replace(/\b\d{6,}:[A-Za-z0-9_-]+\b/g, "[redacted telegram token]")
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [redacted]")
    .replace(/(password|secret|token|api[_-]?key)=([^&\s]+)/gi, "$1=[redacted]")
    .slice(0, 240);
}

function sanitizeDiagnosticChannel(channel: NotificationChannelResult) {
  return {
    channel: channel.channel,
    status: channel.status,
    message: sanitizeDiagnosticReason(channel.message),
    error: sanitizeDiagnosticReason(channel.error)
  };
}

function diagnosticPayload(event: DiagnosticLeadEvent, formData: FormData) {
  const name = readString(formData.get("name")) || "Test Lead";
  const companyName = readString(formData.get("companyName")) || "Demo Company";
  const email = readString(formData.get("email")) || "lead-test@example.com";
  const phone = readString(formData.get("phone")) || "+86 13800000000";
  const subject = readString(formData.get("subject")) || "Lead notification diagnostic";
  const defaultDiagnosticMessage = "This is a simulated lead notification diagnostic message.";
  const productInquiryDiagnosticMessage = [
    "[Product Inquiry]",
    "Product: Sample Standard Plan",
    "Slug: sample-standard-plan",
    "Locale: en",
    "Source Path: /en/products/sample-standard-plan",
    "",
    "Customer message:",
    "I would like to know the setup time and payment options."
  ].join("\n");
  const messageInput = readString(formData.get("message"));
  const message =
    event === "product_inquiry"
      ? (!messageInput || messageInput === defaultDiagnosticMessage ? productInquiryDiagnosticMessage : messageInput)
      : messageInput || defaultDiagnosticMessage;
  const base = {
    adminPath: "/admin/contact/messages",
    name,
    email
  };

  if (event === "new_message" || event === "product_inquiry") {
    return {
      ...base,
      companyName,
      phone,
      subject,
      message
    };
  }

  if (event === "customer_ticket" || event === "customer_ticket_reply") {
    return {
      ...base,
      adminPath: "/admin/customers/tickets/demo-ticket",
      notificationKind: event,
      category: "general",
      subject: event === "customer_ticket_reply" ? "客户回复工单诊断" : "新客户工单诊断",
      message: event === "customer_ticket_reply" ? "这是模拟的客户工单回复，不会创建真实记录。" : "这是模拟的新客户工单，不会创建真实记录。"
    };
  }

  if (event === "high_priority") {
    return {
      ...base,
      fromPriority: "normal",
      toPriority: "high",
      actorName: "Notification Diagnostic"
    };
  }

  return {
    ...base,
    fromStatus: "new",
    toStatus: "read",
    actorName: "Notification Diagnostic"
  };
}

export async function saveTelegramNotificationSettings(formData: FormData) {
  await requireSuperAdmin("/admin/notifications/telegram");

  const current = await getNotificationSettings();
  const telegramBotToken = finalSecret(
    readString(formData.get("telegramBotToken")),
    current.telegramBotToken,
    readBoolean(formData, "clearTelegramBotToken")
  );
  const telegramChatId = readString(formData.get("telegramChatId"));

  if (!isLikelyTelegramBotToken(telegramBotToken)) {
    return { ok: false, error: "invalid_token" };
  }

  if (!isLikelyTelegramChatId(telegramChatId)) {
    return { ok: false, error: "invalid_chat_id" };
  }

  const telegramEnabled = readBoolean(formData, "telegramEnabled");
  const telegramConfigError = getChannelEnablementError("telegram", telegramEnabled, [telegramBotToken, telegramChatId]);
  if (telegramConfigError) return { ok: false, error: telegramConfigError };

  return saveSettings({
    ...current,
    telegramEnabled,
    telegramBotToken,
    telegramChatId
  }, "update_telegram_settings");
}

export async function saveSmtpNotificationSettings(formData: FormData) {
  await requireSuperAdmin("/admin/notifications/smtp");

  const current = await getNotificationSettings();
  const adminNotificationEmail = readString(formData.get("adminNotificationEmail"));
  const emailFromAddress = readString(formData.get("emailFromAddress"));
  const smtpPort = readString(formData.get("smtpPort")) || "465";
  const adminEmails = parseEmailList(adminNotificationEmail);
  const smtpEnabled = readBoolean(formData, "smtpEnabled");

  if (!/^\d+$/.test(smtpPort) || Number(smtpPort) < 1 || Number(smtpPort) > 65535) {
    return { ok: false, error: "invalid_smtp_port" };
  }

  if (adminEmails.some((email) => !isEmail(email))) {
    return { ok: false, error: "invalid_admin_email" };
  }

  if (emailFromAddress && !isEmail(emailFromAddress)) {
    return { ok: false, error: "invalid_from_email" };
  }

  const smtpPassword = finalSecret(
    readString(formData.get("smtpPassword")),
    current.smtpPassword,
    readBoolean(formData, "clearSmtpPassword")
  );
  const smtpHost = readString(formData.get("smtpHost"));
  const smtpUser = readString(formData.get("smtpUser"));
  const smtpConfigError = getChannelEnablementError("smtp", smtpEnabled, [smtpHost, smtpPort, smtpUser, smtpPassword, adminEmails.length]);
  if (smtpConfigError) return { ok: false, error: smtpConfigError };
  const provider = resolveEmailProviderAfterChannelSave(current, "smtp", smtpEnabled);

  return saveSettings({
    ...current,
    ...provider,
    adminNotificationEmail,
    emailFromName: readString(formData.get("emailFromName")) || current.emailFromName,
    emailFromAddress,
    smtpHost,
    smtpPort,
    smtpUser,
    smtpPassword,
    smtpSecure: readBoolean(formData, "smtpSecure")
  }, "update_smtp_settings");
}

export async function saveGmailNotificationSettings(formData: FormData) {
  await requireSuperAdmin("/admin/notifications/gmail");

  const current = await getNotificationSettings();
  const gmailRefreshToken = finalSecret(
    readString(formData.get("gmailRefreshToken")),
    current.gmailRefreshToken,
    readBoolean(formData, "clearGmailRefreshToken")
  );
  const gmailSenderEmail = readString(formData.get("gmailSenderEmail"));
  const adminNotificationEmail = readString(formData.get("adminNotificationEmail"));
  const adminEmails = parseEmailList(adminNotificationEmail);
  const gmailEnabled = readBoolean(formData, "gmailEnabled");

  if (gmailSenderEmail && !isEmail(gmailSenderEmail)) {
    return { ok: false, error: "invalid_gmail_sender" };
  }

  if (adminEmails.some((email) => !isEmail(email))) {
    return { ok: false, error: "invalid_admin_email" };
  }

  const gmailClientId = readString(formData.get("gmailClientId"));
  const gmailClientSecret = finalSecret(
    readString(formData.get("gmailClientSecret")),
    current.gmailClientSecret,
    readBoolean(formData, "clearGmailClientSecret")
  );
  const gmailConfigError = getChannelEnablementError("gmail", gmailEnabled, [
    gmailClientId,
    gmailClientSecret,
    gmailRefreshToken,
    gmailSenderEmail,
    adminEmails.length
  ]);
  if (gmailConfigError) return { ok: false, error: gmailConfigError };
  const provider = resolveEmailProviderAfterChannelSave(current, "gmail_api", gmailEnabled);

  return saveSettings({
    ...current,
    ...provider,
    adminNotificationEmail,
    gmailClientId,
    gmailClientSecret,
    gmailRefreshToken,
    gmailSenderEmail,
    gmailConnectedAt: gmailRefreshToken ? current.gmailConnectedAt || new Date().toISOString() : ""
  }, "update_gmail_settings");
}

export async function saveNotificationEventSettings(formData: FormData) {
  await requireSuperAdmin("/admin/notifications/events");

  const current = await getNotificationSettings();

  return saveSettings({
    ...current,
    notifyNewOrder: readBoolean(formData, "notifyNewOrder"),
    notifyNewContactMessage: readBoolean(formData, "notifyNewContactMessage"),
    notifyNewUserRegistration: readBoolean(formData, "notifyNewUserRegistration"),
    notifyNewProductReview: readBoolean(formData, "notifyNewProductReview"),
    notifyOrderStatusChanged: readBoolean(formData, "notifyOrderStatusChanged"),
    notifyPaymentStatusChanged: readBoolean(formData, "notifyPaymentStatusChanged"),
    notifyShipmentUpdated: readBoolean(formData, "notifyShipmentUpdated"),
    emailNotifyNewOrder: readBoolean(formData, "emailNotifyNewOrder"),
    emailNotifyNewContactMessage: readBoolean(formData, "emailNotifyNewContactMessage"),
    emailNotifyNewUserRegistration: readBoolean(formData, "emailNotifyNewUserRegistration"),
    emailNotifyNewProductReview: readBoolean(formData, "emailNotifyNewProductReview"),
    emailNotifyOrderStatusChanged: readBoolean(formData, "emailNotifyOrderStatusChanged"),
    emailNotifyPaymentStatusChanged: readBoolean(formData, "emailNotifyPaymentStatusChanged"),
    emailNotifyShipmentUpdated: readBoolean(formData, "emailNotifyShipmentUpdated")
  }, "update_notification_event_settings");
}

export async function saveLeadNotificationSettings(
  formData: FormData
): Promise<{ ok: boolean; error?: string }> {
  await requireSuperAdmin("/admin/notifications/leads");

  const current = await getLeadNotificationSettings();
  const saved = await saveLeadNotificationSettingsValue({
    enabled: readBoolean(formData, "enabled"),
    events: leadNotificationEventKeys.reduce((events, key) => {
      events[key] = readBoolean(formData, key);
      return events;
    }, { ...current.events })
  });

  revalidatePath("/admin/notifications");
  revalidatePath("/admin/notifications/leads");

  await writeAuditLog({
    action: "update_customer_communication_notification_settings",
    entityType: "settings",
    entityId: leadNotificationSettingsKey,
    entityLabel: "客户沟通通知规则",
    after: saved
  });

  return { ok: true };
}

export async function sendLeadNotificationDiagnostic(formData: FormData) {
  await requireSuperAdmin("/admin/notifications/leads");

  const event = readString(formData.get("event"));
  if (!isDiagnosticLeadEvent(event)) {
    return { ok: false, error: "invalid_event" };
  }

  const notificationEvent: LeadNotificationEvent = event === "product_inquiry" || event === "customer_ticket" || event === "customer_ticket_reply"
    ? "new_message"
    : event;
  const result = await sendLeadNotificationIfEnabled(notificationEvent, diagnosticPayload(event, formData));
  const channels = (result.channels ?? []).map(sanitizeDiagnosticChannel);
  const response = {
    ok: true,
    event,
    sent: result.sent,
    skipped: result.skipped,
    failed: result.failed,
    reason: sanitizeDiagnosticReason(result.reason),
    attempted: Boolean(result.attempted),
    channels
  };

  await writeAuditLog({
    action: "simulate_lead_notification",
    entityType: "settings",
    entityId: leadNotificationSettingsKey,
    entityLabel: "客户沟通通知诊断",
    after: {
      event,
      sent: response.sent,
      skipped: response.skipped,
      failed: response.failed,
      reason: response.reason,
      attempted: response.attempted,
      channels
    }
  });

  return response;
}

export async function sendTelegramTestNotification(formData: FormData) {
  await requireSuperAdmin("/admin/notifications/telegram");

  const settings = await getNotificationSettings();
  const message =
    readString(formData.get("testMessage")) ||
    testNotificationText("telegram", settings.emailFromName);

  if (!settings.telegramBotToken || !settings.telegramChatId) {
    return { ok: false, error: telegramTestErrorMessage("missing_config") };
  }

  const result = await sendTelegramMessage({
    botToken: settings.telegramBotToken,
    chatId: settings.telegramChatId,
    message
  });

  return result.ok ? { ok: true } : { ok: false, error: telegramTestErrorMessage(result.error) };
}

export async function sendSmtpTestNotification(formData: FormData) {
  await requireSuperAdmin("/admin/notifications/smtp");

  const settings = await getNotificationSettings();
  const recipients = parseEmailList(readString(formData.get("testEmail")) || settings.adminNotificationEmail);
  const missing = [
    !settings.smtpHost ? "SMTP Host" : "",
    !settings.smtpPort ? "SMTP Port" : "",
    !settings.smtpUser ? "SMTP User" : "",
    !settings.smtpPassword ? "SMTP Password" : "",
    !recipients.length ? "测试收件邮箱" : ""
  ].filter(Boolean);

  if (missing.length) {
    return { ok: false, error: `SMTP 配置不完整，缺少：${missing.join("、")}。` };
  }

  if (recipients.some((email) => !isEmail(email))) {
    return { ok: false, error: "测试收件邮箱格式不正确。" };
  }

  const message =
    readString(formData.get("testMessage")) ||
    testNotificationText("smtp", settings.emailFromName);
  const result = await sendConfiguredEmail(emailProviderSettings(settings, "smtp"), {
    to: recipients,
    subject: testEmailSubject(settings.emailFromName),
    text: message,
    html: testEmailHtml(message)
  });

  return result.ok
    ? { ok: true }
    : { ok: false, error: result.error || "SMTP 测试邮件发送失败，请检查配置。" };
}

export async function sendGmailTestNotification(formData: FormData) {
  await requireSuperAdmin("/admin/notifications/gmail");

  const settings = await getNotificationSettings();
  const recipients = parseEmailList(readString(formData.get("testEmail")) || settings.adminNotificationEmail);
  const missing = [
    !settings.gmailClientId ? "Client ID" : "",
    !settings.gmailClientSecret ? "Client Secret" : "",
    !settings.gmailRefreshToken ? "Refresh Token" : "",
    !settings.gmailSenderEmail ? "Gmail Sender Email" : "",
    !recipients.length ? "测试收件邮箱" : ""
  ].filter(Boolean);

  if (missing.length) {
    return { ok: false, error: `Gmail API 配置不完整，缺少：${missing.join("、")}。` };
  }

  if (recipients.some((email) => !isEmail(email))) {
    return { ok: false, error: "测试收件邮箱格式不正确。" };
  }

  const message =
    readString(formData.get("testMessage")) ||
    testNotificationText("gmail", settings.emailFromName);
  const result = await sendConfiguredEmail(emailProviderSettings(settings, "gmail_api"), {
    to: recipients,
    subject: testEmailSubject(settings.emailFromName),
    text: message,
    html: testEmailHtml(message)
  });

  return result.ok
    ? { ok: true }
    : { ok: false, error: result.error || "Gmail API 测试邮件发送失败，请检查配置。" };
}
