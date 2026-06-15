"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { sendTelegramMessage } from "@/lib/notifications";
import { sendMail } from "@/lib/mail-adapter";
import { prisma } from "@/lib/prisma";
import { getNotificationSettings } from "@/lib/settings/notification-settings";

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

function formatFromAddress(name: string, address: string) {
  const trimmedAddress = address.trim();
  const trimmedName = name.trim();

  if (!trimmedAddress) return "";
  return trimmedName ? `${trimmedName} <${trimmedAddress}>` : trimmedAddress;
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

  const settings = {
    emailEnabled: readBoolean(formData, "emailEnabled"),
    adminNotificationEmail,
    emailFromName,
    emailFromAddress,
    emailNotifyNewOrder: readBoolean(formData, "emailNotifyNewOrder"),
    emailNotifyNewContactMessage: readBoolean(formData, "emailNotifyNewContactMessage"),
    emailNotifyNewUserRegistration: readBoolean(formData, "emailNotifyNewUserRegistration"),
    emailNotifyOrderStatusChanged: readBoolean(formData, "emailNotifyOrderStatusChanged"),
    emailNotifyPaymentStatusChanged: readBoolean(formData, "emailNotifyPaymentStatusChanged"),
    emailNotifyShipmentUpdated: readBoolean(formData, "emailNotifyShipmentUpdated"),
    telegramEnabled: readBoolean(formData, "telegramEnabled"),
    telegramBotToken: clearTelegramBotToken ? "" : telegramBotToken,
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

  const result = await sendMail({
    to: recipients,
    from: formatFromAddress(settings.emailFromName, settings.emailFromAddress) || undefined,
    subject: "Test email from B2C Store",
    text: "desinged by T",
    html: "<p>desinged by T</p>"
  });

  if (!result.ok && result.error === "smtp_not_configured") {
    return { ok: false, error: "SMTP 尚未配置，請檢查服務器環境變量。" };
  }

  return result.ok ? { ok: true } : { ok: false, error: "測試郵件發送失敗，請檢查 SMTP 配置。" };
}
