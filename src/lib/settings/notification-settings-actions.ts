"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { sendTelegramMessage } from "@/lib/notifications";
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

export async function updateNotificationSettings(formData: FormData) {
  await requireSuperAdmin("/admin/notifications");

  const current = await getNotificationSettings();
  const rawToken = readString(formData.get("telegramBotToken"));
  const telegramBotToken = rawToken || current.telegramBotToken;
  const clearTelegramBotToken = readBoolean(formData, "clearTelegramBotToken");
  const telegramChatId = readString(formData.get("telegramChatId"));

  if (!clearTelegramBotToken && !isLikelyTelegramBotToken(telegramBotToken)) {
    return { ok: false, error: "invalid_token" };
  }

  if (!isLikelyTelegramChatId(telegramChatId)) {
    return { ok: false, error: "invalid_chat_id" };
  }

  const settings = {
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
    readString(formData.get("testMessage")) || "SSR China Telegram notification test";

  if (!settings.telegramBotToken || !settings.telegramChatId) {
    return { ok: false, error: "missing_config" };
  }

  const result = await sendTelegramMessage({
    botToken: settings.telegramBotToken,
    chatId: settings.telegramChatId,
    message
  });

  return result.ok ? { ok: true } : { ok: false, error: "send_failed" };
}
