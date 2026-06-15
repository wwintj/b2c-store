import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type NotificationSettings = {
  emailEnabled: boolean;
  adminNotificationEmail: string;
  emailFromName: string;
  emailFromAddress: string;
  emailNotifyNewOrder: boolean;
  emailNotifyNewContactMessage: boolean;
  emailNotifyNewUserRegistration: boolean;
  emailNotifyOrderStatusChanged: boolean;
  emailNotifyPaymentStatusChanged: boolean;
  emailNotifyShipmentUpdated: boolean;
  telegramEnabled: boolean;
  telegramBotToken: string;
  telegramChatId: string;
  notifyNewOrder: boolean;
  notifyNewContactMessage: boolean;
  notifyNewUserRegistration: boolean;
  notifyOrderStatusChanged: boolean;
  notifyPaymentStatusChanged: boolean;
};

export const defaultNotificationSettings: NotificationSettings = {
  emailEnabled: false,
  adminNotificationEmail: "",
  emailFromName: "B2C Store",
  emailFromAddress: "",
  emailNotifyNewOrder: true,
  emailNotifyNewContactMessage: true,
  emailNotifyNewUserRegistration: false,
  emailNotifyOrderStatusChanged: true,
  emailNotifyPaymentStatusChanged: true,
  emailNotifyShipmentUpdated: true,
  telegramEnabled: false,
  telegramBotToken: "",
  telegramChatId: "",
  notifyNewOrder: true,
  notifyNewContactMessage: true,
  notifyNewUserRegistration: false,
  notifyOrderStatusChanged: true,
  notifyPaymentStatusChanged: true
};

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function readBoolean(record: Record<string, unknown>, key: keyof NotificationSettings) {
  return typeof record[key] === "boolean"
    ? Boolean(record[key])
    : defaultNotificationSettings[key] === true;
}

function normalizeNotificationSettings(
  value: Prisma.JsonValue | undefined
): NotificationSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return defaultNotificationSettings;
  }

  const record = value as Record<string, unknown>;

  return {
    emailEnabled: readBoolean(record, "emailEnabled"),
    adminNotificationEmail: readString(record.adminNotificationEmail),
    emailFromName: readString(record.emailFromName) || defaultNotificationSettings.emailFromName,
    emailFromAddress: readString(record.emailFromAddress),
    emailNotifyNewOrder: readBoolean(record, "emailNotifyNewOrder"),
    emailNotifyNewContactMessage: readBoolean(record, "emailNotifyNewContactMessage"),
    emailNotifyNewUserRegistration: readBoolean(record, "emailNotifyNewUserRegistration"),
    emailNotifyOrderStatusChanged: readBoolean(record, "emailNotifyOrderStatusChanged"),
    emailNotifyPaymentStatusChanged: readBoolean(record, "emailNotifyPaymentStatusChanged"),
    emailNotifyShipmentUpdated: readBoolean(record, "emailNotifyShipmentUpdated"),
    telegramEnabled: readBoolean(record, "telegramEnabled"),
    telegramBotToken: readString(record.telegramBotToken),
    telegramChatId: readString(record.telegramChatId),
    notifyNewOrder: readBoolean(record, "notifyNewOrder"),
    notifyNewContactMessage: readBoolean(record, "notifyNewContactMessage"),
    notifyNewUserRegistration: readBoolean(record, "notifyNewUserRegistration"),
    notifyOrderStatusChanged: readBoolean(record, "notifyOrderStatusChanged"),
    notifyPaymentStatusChanged: readBoolean(record, "notifyPaymentStatusChanged")
  };
}

export function maskTelegramToken(token: string) {
  const value = token.trim();
  if (!value) return "";

  const [prefix, rest = ""] = value.split(":");
  if (!rest) {
    return `${value.slice(0, 4)}***${value.slice(-3)}`;
  }

  return `${prefix}:${rest.slice(0, 3)}***${rest.slice(-3)}`;
}

export async function getNotificationSettings() {
  noStore();

  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: "notification_settings" }
    });

    return normalizeNotificationSettings(setting?.value);
  } catch {
    return defaultNotificationSettings;
  }
}
