import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/security/secret-crypto";
import { getPublicSiteName, resolvePublicSiteName } from "@/lib/site-url";

export type EmailProvider = "disabled" | "smtp" | "gmail_api";

export type NotificationSettings = {
  emailEnabled: boolean;
  emailProvider: EmailProvider;
  adminNotificationEmail: string;
  emailFromName: string;
  emailFromAddress: string;
  smtpHost: string;
  smtpPort: string;
  smtpUser: string;
  smtpPassword: string;
  smtpSecure: boolean;
  gmailClientId: string;
  gmailClientSecret: string;
  gmailRefreshToken: string;
  gmailSenderEmail: string;
  gmailConnectedAt: string;
  emailNotifyNewOrder: boolean;
  emailNotifyNewContactMessage: boolean;
  emailNotifyNewUserRegistration: boolean;
  emailNotifyNewProductReview: boolean;
  emailNotifyOrderStatusChanged: boolean;
  emailNotifyPaymentStatusChanged: boolean;
  emailNotifyShipmentUpdated: boolean;
  telegramEnabled: boolean;
  telegramBotToken: string;
  telegramChatId: string;
  notifyNewOrder: boolean;
  notifyNewContactMessage: boolean;
  notifyNewUserRegistration: boolean;
  notifyNewProductReview: boolean;
  notifyOrderStatusChanged: boolean;
  notifyPaymentStatusChanged: boolean;
  notifyShipmentUpdated: boolean;
};

export const defaultNotificationSettings: NotificationSettings = {
  emailEnabled: false,
  emailProvider: "disabled",
  adminNotificationEmail: "",
  emailFromName: "",
  emailFromAddress: "",
  smtpHost: "",
  smtpPort: "465",
  smtpUser: "",
  smtpPassword: "",
  smtpSecure: true,
  gmailClientId: "",
  gmailClientSecret: "",
  gmailRefreshToken: "",
  gmailSenderEmail: "",
  gmailConnectedAt: "",
  emailNotifyNewOrder: true,
  emailNotifyNewContactMessage: true,
  emailNotifyNewUserRegistration: false,
  emailNotifyNewProductReview: true,
  emailNotifyOrderStatusChanged: true,
  emailNotifyPaymentStatusChanged: true,
  emailNotifyShipmentUpdated: true,
  telegramEnabled: false,
  telegramBotToken: "",
  telegramChatId: "",
  notifyNewOrder: true,
  notifyNewContactMessage: true,
  notifyNewUserRegistration: false,
  notifyNewProductReview: true,
  notifyOrderStatusChanged: true,
  notifyPaymentStatusChanged: true,
  notifyShipmentUpdated: true
};

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function readBoolean(record: Record<string, unknown>, key: keyof NotificationSettings) {
  return typeof record[key] === "boolean"
    ? Boolean(record[key])
    : defaultNotificationSettings[key] === true;
}

function readEmailProvider(value: unknown): EmailProvider {
  return value === "smtp" || value === "gmail_api" || value === "disabled" ? value : "disabled";
}

function readSecret(record: Record<string, unknown>, key: string) {
  const value = readString(record[key]);
  if (!value) return "";

  try {
    return decryptSecret(value);
  } catch {
    return "";
  }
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
    emailProvider: readEmailProvider(record.emailProvider),
    adminNotificationEmail: readString(record.adminNotificationEmail),
    emailFromName: readString(record.emailFromName) || defaultNotificationSettings.emailFromName,
    emailFromAddress: readString(record.emailFromAddress),
    smtpHost: readString(record.smtpHost),
    smtpPort: readString(record.smtpPort) || defaultNotificationSettings.smtpPort,
    smtpUser: readString(record.smtpUser),
    smtpPassword: readSecret(record, "smtpPassword"),
    smtpSecure:
      typeof record.smtpSecure === "boolean"
        ? Boolean(record.smtpSecure)
        : defaultNotificationSettings.smtpSecure,
    gmailClientId: readString(record.gmailClientId),
    gmailClientSecret: readSecret(record, "gmailClientSecret"),
    gmailRefreshToken: readSecret(record, "gmailRefreshToken"),
    gmailSenderEmail: readString(record.gmailSenderEmail),
    gmailConnectedAt: readString(record.gmailConnectedAt),
    emailNotifyNewOrder: readBoolean(record, "emailNotifyNewOrder"),
    emailNotifyNewContactMessage: readBoolean(record, "emailNotifyNewContactMessage"),
    emailNotifyNewUserRegistration: readBoolean(record, "emailNotifyNewUserRegistration"),
    emailNotifyNewProductReview: readBoolean(record, "emailNotifyNewProductReview"),
    emailNotifyOrderStatusChanged: readBoolean(record, "emailNotifyOrderStatusChanged"),
    emailNotifyPaymentStatusChanged: readBoolean(record, "emailNotifyPaymentStatusChanged"),
    emailNotifyShipmentUpdated: readBoolean(record, "emailNotifyShipmentUpdated"),
    telegramEnabled: readBoolean(record, "telegramEnabled"),
    telegramBotToken: readSecret(record, "telegramBotToken"),
    telegramChatId: readString(record.telegramChatId),
    notifyNewOrder: readBoolean(record, "notifyNewOrder"),
    notifyNewContactMessage: readBoolean(record, "notifyNewContactMessage"),
    notifyNewUserRegistration: readBoolean(record, "notifyNewUserRegistration"),
    notifyNewProductReview: readBoolean(record, "notifyNewProductReview"),
    notifyOrderStatusChanged: readBoolean(record, "notifyOrderStatusChanged"),
    notifyPaymentStatusChanged: readBoolean(record, "notifyPaymentStatusChanged"),
    notifyShipmentUpdated: readBoolean(record, "notifyShipmentUpdated")
  };
}

export type PublicNotificationSettings = Omit<
  NotificationSettings,
  "telegramBotToken" | "smtpPassword" | "gmailClientSecret" | "gmailRefreshToken"
> & {
  hasTelegramBotToken: boolean;
  hasSmtpPassword: boolean;
  hasGmailClientSecret: boolean;
  hasGmailRefreshToken: boolean;
};

export function toPublicNotificationSettings(
  settings: NotificationSettings
): PublicNotificationSettings {
  const { telegramBotToken, smtpPassword, gmailClientSecret, gmailRefreshToken, ...rest } = settings;

  return {
    ...rest,
    hasTelegramBotToken: Boolean(telegramBotToken),
    hasSmtpPassword: Boolean(smtpPassword),
    hasGmailClientSecret: Boolean(gmailClientSecret),
    hasGmailRefreshToken: Boolean(gmailRefreshToken)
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
    const [setting, frontendSiteNameSetting] = await Promise.all([
      prisma.systemSetting.findUnique({
        where: { key: "notification_settings" }
      }),
      prisma.systemSetting.findUnique({
        where: { key: "frontend_site_name" },
        select: { value: true }
      })
    ]);
    const settings = normalizeNotificationSettings(setting?.value);
    const configuredSiteName =
      typeof frontendSiteNameSetting?.value === "string"
        ? frontendSiteNameSetting.value
        : "";

    return {
      ...settings,
      emailFromName:
        settings.emailFromName || resolvePublicSiteName(configuredSiteName)
    };
  } catch {
    return {
      ...defaultNotificationSettings,
      emailFromName: getPublicSiteName()
    };
  }
}
