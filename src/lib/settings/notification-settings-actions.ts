"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { sendConfiguredEmail, sendTelegramMessage } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import {
  getNotificationSettings,
  type EmailProvider
} from "@/lib/settings/notification-settings";
import { canEncryptSecrets, encryptSecret } from "@/lib/security/secret-crypto";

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
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function readEmailProvider(value: string): EmailProvider {
  return value === "smtp" || value === "gmail_api" || value === "disabled" ? value : "disabled";
}

function finalSecret(newValue: string, currentValue: string, clear: boolean) {
  if (clear) return "";
  return newValue || currentValue;
}

function encryptedOrEmpty(value: string) {
  return value ? encryptSecret(value) : "";
}

function telegramTestErrorMessage(error: string | undefined) {
  if (!error || error === "send_failed") {
    return "測試通知發送失敗，請檢查 Bot Token 和 Chat ID。";
  }

  if (error === "missing_config") {
    return "請先保存 Telegram Bot Token 和 Chat ID。";
  }

  if (error === "telegram_timeout") {
    return "Telegram 連線逾時，請稍後再試或檢查 VPS 是否能連線 Telegram。";
  }

  return error;
}

export async function updateNotificationSettings(formData: FormData) {
  await requireSuperAdmin("/admin/notifications");

  const current = await getNotificationSettings();
  const rawToken = readString(formData.get("telegramBotToken"));
  const telegramBotToken = rawToken || current.telegramBotToken;
  const clearTelegramBotToken = readBoolean(formData, "clearTelegramBotToken");
  const telegramChatId = readString(formData.get("telegramChatId"));
  const adminNotificationEmail = readString(formData.get("adminNotificationEmail"));
  const emailFromName = readString(formData.get("emailFromName")) || "B2C Store";
  const emailFromAddress = readString(formData.get("emailFromAddress"));
  const emailProvider = readEmailProvider(readString(formData.get("emailProvider")));
  const smtpHost = readString(formData.get("smtpHost"));
  const smtpPort = readString(formData.get("smtpPort")) || "465";
  const smtpUser = readString(formData.get("smtpUser"));
  const smtpPassword = finalSecret(
    readString(formData.get("smtpPassword")),
    current.smtpPassword,
    readBoolean(formData, "clearSmtpPassword")
  );
  const gmailClientId = readString(formData.get("gmailClientId"));
  const gmailClientSecret = finalSecret(
    readString(formData.get("gmailClientSecret")),
    current.gmailClientSecret,
    readBoolean(formData, "clearGmailClientSecret")
  );
  const gmailRefreshToken = finalSecret(
    readString(formData.get("gmailRefreshToken")),
    current.gmailRefreshToken,
    readBoolean(formData, "clearGmailRefreshToken")
  );
  const gmailSenderEmail = readString(formData.get("gmailSenderEmail"));
  const gmailConnectedAt = gmailRefreshToken
    ? current.gmailConnectedAt || new Date().toISOString()
    : "";
  const adminEmails = parseEmailList(adminNotificationEmail);

  if (!clearTelegramBotToken && !isLikelyTelegramBotToken(telegramBotToken)) {
    return { ok: false, error: "invalid_token" };
  }

  if (!isLikelyTelegramChatId(telegramChatId)) {
    return { ok: false, error: "invalid_chat_id" };
  }

  if (adminEmails.some((email) => !isEmail(email))) {
    return { ok: false, error: "invalid_admin_email" };
  }

  if (emailFromAddress && !isEmail(emailFromAddress)) {
    return { ok: false, error: "invalid_from_email" };
  }

  if (gmailSenderEmail && !isEmail(gmailSenderEmail)) {
    return { ok: false, error: "invalid_gmail_sender" };
  }

  if ((telegramBotToken || smtpPassword || gmailClientSecret || gmailRefreshToken) && !canEncryptSecrets()) {
    return { ok: false, error: "missing_crypto_secret" };
  }

  const settings = {
    emailEnabled: readBoolean(formData, "emailEnabled"),
    emailProvider,
    adminNotificationEmail,
    emailFromName,
    emailFromAddress,
    smtpHost,
    smtpPort,
    smtpUser,
    smtpPassword: encryptedOrEmpty(smtpPassword),
    smtpSecure: readBoolean(formData, "smtpSecure"),
    gmailClientId,
    gmailClientSecret: encryptedOrEmpty(gmailClientSecret),
    gmailRefreshToken: encryptedOrEmpty(gmailRefreshToken),
    gmailSenderEmail,
    gmailConnectedAt,
    emailNotifyNewOrder: readBoolean(formData, "emailNotifyNewOrder"),
    emailNotifyNewContactMessage: readBoolean(formData, "emailNotifyNewContactMessage"),
    emailNotifyNewUserRegistration: readBoolean(formData, "emailNotifyNewUserRegistration"),
    emailNotifyOrderStatusChanged: readBoolean(formData, "emailNotifyOrderStatusChanged"),
    emailNotifyPaymentStatusChanged: readBoolean(formData, "emailNotifyPaymentStatusChanged"),
    emailNotifyShipmentUpdated: readBoolean(formData, "emailNotifyShipmentUpdated"),
    telegramEnabled: readBoolean(formData, "telegramEnabled"),
    telegramBotToken: clearTelegramBotToken ? "" : encryptedOrEmpty(telegramBotToken),
    telegramChatId,
    notifyNewOrder: readBoolean(formData, "notifyNewOrder"),
    notifyNewContactMessage: readBoolean(formData, "notifyNewContactMessage"),
    notifyNewUserRegistration: readBoolean(formData, "notifyNewUserRegistration"),
    notifyOrderStatusChanged: readBoolean(formData, "notifyOrderStatusChanged"),
    notifyPaymentStatusChanged: readBoolean(formData, "notifyPaymentStatusChanged")
  };

  await prisma.systemSetting.upsert({
    where: { key: "notification_settings" },
    update: {
      value: settings,
      description: "Controls admin email and Telegram notification channels."
    },
    create: {
      key: "notification_settings",
      value: settings,
      description: "Controls admin email and Telegram notification channels."
    }
  });

  revalidatePath("/admin/notifications");
  return { ok: true };
}

export async function sendTelegramTestNotification(formData: FormData) {
  await requireSuperAdmin("/admin/notifications");

  const settings = await getNotificationSettings();
  const message =
    readString(formData.get("testMessage")) || "desinged by T";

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

export async function sendTestEmailNotification(formData: FormData) {
  await requireSuperAdmin("/admin/notifications");

  const settings = await getNotificationSettings();
  const submittedEmail = readString(formData.get("testEmail"));
  const recipients = parseEmailList(submittedEmail || settings.adminNotificationEmail);

  if (!recipients.length) {
    return { ok: false, error: "請先填寫管理員通知郵箱。" };
  }

  if (recipients.some((email) => !isEmail(email))) {
    return { ok: false, error: "管理員通知郵箱格式不正確。" };
  }

  const result = await sendConfiguredEmail(settings, {
    to: recipients,
    subject: "Test email from B2C Store",
    text: "desinged by T",
    html: "<p>desinged by T</p>"
  });

  if (!result.ok && result.error === "smtp_not_configured") {
    return { ok: false, error: "SMTP 尚未配置，請檢查 SMTP 主機、賬號和密碼。" };
  }

  if (!result.ok && result.error === "gmail_not_configured") {
    return { ok: false, error: "Gmail API 尚未配置，請檢查 Client ID、Client Secret、Refresh Token 和發件郵箱。" };
  }

  if (!result.ok && result.error === "email_disabled") {
    return { ok: false, error: "請先啟用郵件通知並選擇郵件發送方式。" };
  }

  return result.ok
    ? { ok: true }
    : { ok: false, error: result.error || "測試郵件發送失敗，請檢查郵件配置。" };
}
