import type {
  EmailProvider,
  NotificationSettings,
  PublicNotificationSettings
} from "@/lib/settings/notification-settings";
import type { LeadNotificationSettings } from "@/lib/settings/lead-notification-settings";

export type EmailProviderState = Pick<NotificationSettings, "emailEnabled" | "emailProvider">;
export type NotificationChannel = "telegram" | "smtp" | "gmail";

export function getChannelEnablementError(
  channel: NotificationChannel,
  enabled: boolean,
  requiredValues: ReadonlyArray<unknown>
) {
  if (!enabled || requiredValues.every(Boolean)) return null;
  return `incomplete_${channel}_config` as const;
}

export function resolveEmailProviderAfterChannelSave(
  current: EmailProviderState,
  channel: Exclude<EmailProvider, "disabled">,
  enabled: boolean
): EmailProviderState {
  if (enabled) {
    return { emailEnabled: true, emailProvider: channel };
  }

  if (current.emailEnabled && current.emailProvider !== channel && current.emailProvider !== "disabled") {
    return current;
  }

  return { emailEnabled: false, emailProvider: "disabled" };
}

export function parseAdminNotificationEmails(value: string) {
  return value.split(",").map((item) => item.trim()).filter(Boolean);
}

const telegramEventKeys = [
  "notifyNewOrder",
  "notifyNewContactMessage",
  "notifyNewUserRegistration",
  "notifyNewProductReview",
  "notifyOrderStatusChanged",
  "notifyPaymentStatusChanged",
  "notifyShipmentUpdated"
] as const;

const emailEventKeys = [
  "emailNotifyNewOrder",
  "emailNotifyNewContactMessage",
  "emailNotifyNewUserRegistration",
  "emailNotifyNewProductReview",
  "emailNotifyOrderStatusChanged",
  "emailNotifyPaymentStatusChanged",
  "emailNotifyShipmentUpdated"
] as const;

export type NotificationChannelHealth = ReturnType<typeof getNotificationChannelHealth>;

export function getNotificationChannelHealth(
  settings: PublicNotificationSettings,
  leadSettings?: LeadNotificationSettings
) {
  const recipientCount = parseAdminNotificationEmails(settings.adminNotificationEmail).length;
  const telegramHasAnyConfig = settings.hasTelegramBotToken || Boolean(settings.telegramChatId);
  const telegramConfigured = settings.hasTelegramBotToken && Boolean(settings.telegramChatId);
  const smtpHasAnyConfig = Boolean(settings.smtpHost || settings.smtpUser || settings.hasSmtpPassword);
  const smtpConfigured = Boolean(
    settings.smtpHost
    && /^\d+$/.test(settings.smtpPort)
    && settings.smtpUser
    && settings.hasSmtpPassword
    && recipientCount
  );
  const gmailHasAnyConfig = Boolean(
    settings.gmailClientId
    || settings.hasGmailClientSecret
    || settings.hasGmailRefreshToken
    || settings.gmailSenderEmail
  );
  const gmailConfigured = Boolean(
    settings.gmailClientId
    && settings.hasGmailClientSecret
    && settings.hasGmailRefreshToken
    && settings.gmailSenderEmail
    && recipientCount
  );
  const currentEmailProvider = settings.emailEnabled ? settings.emailProvider : "disabled";
  const smtpCurrent = currentEmailProvider === "smtp";
  const gmailCurrent = currentEmailProvider === "gmail_api";
  const telegramAvailable = settings.telegramEnabled && telegramConfigured;
  const emailAvailable = smtpCurrent ? smtpConfigured : gmailCurrent ? gmailConfigured : false;
  const issues: string[] = [];

  if (settings.telegramEnabled && !settings.hasTelegramBotToken) issues.push("Telegram 已启用但缺少 Bot Token。");
  if (settings.telegramEnabled && !settings.telegramChatId) issues.push("Telegram 已启用但缺少 Chat ID。");
  if (!settings.telegramEnabled && telegramConfigured) issues.push("Telegram 已配置但未启用。");
  if (settings.emailEnabled && settings.emailProvider === "disabled") issues.push("邮件总开关已启用，但当前邮件 Provider 为未启用。");
  if (smtpCurrent && !smtpConfigured) issues.push("SMTP 当前已启用，但配置不完整。");
  if (gmailCurrent && !gmailConfigured) issues.push("Gmail API 当前已启用，但配置不完整。");
  if (leadSettings?.enabled && !telegramAvailable && !emailAvailable) {
    issues.push("客户沟通通知已启用，但当前没有可用的 Telegram 或邮件通道。");
  }

  return {
    currentEmailProvider,
    currentEmailLabel: currentEmailProvider === "smtp" ? "SMTP" : currentEmailProvider === "gmail_api" ? "Gmail API" : "未启用",
    recipientCount,
    telegram: {
      hasAnyConfig: telegramHasAnyConfig,
      configured: telegramConfigured,
      enabled: settings.telegramEnabled,
      available: telegramAvailable,
      configurationLabel: telegramConfigured ? "完整" : telegramHasAnyConfig ? "配置不完整" : "未配置",
      runtimeLabel: settings.telegramEnabled ? (telegramConfigured ? "已启用" : "配置不完整") : telegramConfigured ? "已配置未启用" : "未配置"
    },
    smtp: {
      hasAnyConfig: smtpHasAnyConfig,
      configured: smtpConfigured,
      current: smtpCurrent,
      configurationLabel: smtpConfigured ? "完整" : smtpHasAnyConfig ? "配置不完整" : "未配置",
      runtimeLabel: smtpCurrent ? (smtpConfigured ? "当前使用" : "配置不完整") : smtpHasAnyConfig ? "备用通道" : "未配置"
    },
    gmail: {
      hasAnyConfig: gmailHasAnyConfig,
      configured: gmailConfigured,
      current: gmailCurrent,
      configurationLabel: gmailConfigured ? "完整" : gmailHasAnyConfig ? "配置不完整" : "未配置",
      runtimeLabel: gmailCurrent ? (gmailConfigured ? "当前使用" : "配置不完整") : gmailHasAnyConfig ? "备用通道" : "未配置"
    },
    emailAvailable,
    enabledTelegramEvents: telegramEventKeys.filter((key) => settings[key]).length,
    enabledEmailEvents: emailEventKeys.filter((key) => settings[key]).length,
    issues
  };
}

export function buildNotificationAuditSummary(settings: NotificationSettings) {
  return {
    telegramEnabled: settings.telegramEnabled,
    telegramConfigured: Boolean(settings.telegramBotToken && settings.telegramChatId),
    telegramChatConfigured: Boolean(settings.telegramChatId),
    emailEnabled: settings.emailEnabled,
    emailProvider: settings.emailProvider,
    adminRecipientCount: parseAdminNotificationEmails(settings.adminNotificationEmail).length,
    smtpConfigured: Boolean(settings.smtpHost && settings.smtpUser && settings.smtpPassword),
    smtpHost: settings.smtpHost,
    smtpPort: settings.smtpPort,
    smtpSecure: settings.smtpSecure,
    gmailConfigured: Boolean(
      settings.gmailClientId
      && settings.gmailClientSecret
      && settings.gmailRefreshToken
      && settings.gmailSenderEmail
    ),
    gmailSenderEmail: settings.gmailSenderEmail,
    enabledTelegramEvents: telegramEventKeys.filter((key) => settings[key]).length,
    enabledEmailEvents: emailEventKeys.filter((key) => settings[key]).length
  };
}
