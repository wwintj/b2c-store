import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolveLeadNotificationRule } from "../src/lib/notifications/lead-notification-routing";
import {
  buildNotificationAuditSummary,
  getChannelEnablementError,
  getNotificationChannelHealth,
  resolveEmailProviderAfterChannelSave
} from "../src/lib/settings/notification-health";

async function run() {
  assert.deepEqual(resolveEmailProviderAfterChannelSave({ emailEnabled: false, emailProvider: "disabled" }, "smtp", true), {
    emailEnabled: true,
    emailProvider: "smtp"
  });
  assert.deepEqual(resolveEmailProviderAfterChannelSave({ emailEnabled: false, emailProvider: "disabled" }, "gmail_api", true), {
    emailEnabled: true,
    emailProvider: "gmail_api"
  });
  assert.deepEqual(resolveEmailProviderAfterChannelSave({ emailEnabled: true, emailProvider: "smtp" }, "smtp", false), {
    emailEnabled: false,
    emailProvider: "disabled"
  });
  assert.deepEqual(resolveEmailProviderAfterChannelSave({ emailEnabled: true, emailProvider: "gmail_api" }, "gmail_api", false), {
    emailEnabled: false,
    emailProvider: "disabled"
  });
  assert.deepEqual(resolveEmailProviderAfterChannelSave({ emailEnabled: true, emailProvider: "gmail_api" }, "smtp", false), {
    emailEnabled: true,
    emailProvider: "gmail_api"
  });
  assert.deepEqual(resolveEmailProviderAfterChannelSave({ emailEnabled: true, emailProvider: "smtp" }, "gmail_api", false), {
    emailEnabled: true,
    emailProvider: "smtp"
  });
  assert.equal(getChannelEnablementError("telegram", true, ["token", "chat-id"]), null);
  assert.equal(getChannelEnablementError("telegram", true, ["", "chat-id"]), "incomplete_telegram_config");
  assert.equal(getChannelEnablementError("smtp", true, ["host", "465", "user", "", 1]), "incomplete_smtp_config");
  assert.equal(getChannelEnablementError("gmail", true, ["id", "secret", "refresh", "sender", 0]), "incomplete_gmail_config");
  assert.equal(getChannelEnablementError("smtp", false, []), null, "disabled backup SMTP may be saved incomplete");
  assert.equal(getChannelEnablementError("gmail", false, []), null, "disabled backup Gmail may be saved incomplete");

  assert.equal(resolveLeadNotificationRule("new_message", "customer_ticket"), "customer_ticket_created");
  assert.equal(resolveLeadNotificationRule("new_message", "customer_ticket_reply"), "customer_ticket_reply");
  assert.equal(resolveLeadNotificationRule("new_message", "product_inquiry"), "new_message");
  assert.equal(resolveLeadNotificationRule("high_priority", "customer_ticket"), "high_priority");

  const configured = {
    emailEnabled: true,
    emailProvider: "smtp" as const,
    adminNotificationEmail: "admin@example.com",
    emailFromName: "Example Store",
    emailFromAddress: "mailer@example.com",
    smtpHost: "smtp.example.com",
    smtpPort: "465",
    smtpUser: "mailer@example.com",
    smtpPassword: "smtp-secret",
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
    telegramEnabled: true,
    telegramBotToken: "123456:secret-token",
    telegramChatId: "-100123",
    notifyNewOrder: true,
    notifyNewContactMessage: true,
    notifyNewUserRegistration: false,
    notifyNewProductReview: true,
    notifyOrderStatusChanged: true,
    notifyPaymentStatusChanged: true,
    notifyShipmentUpdated: true
  };
  const { telegramBotToken, smtpPassword, gmailClientSecret, gmailRefreshToken, ...publicValues } = configured;
  const publicConfigured = {
    ...publicValues,
    hasTelegramBotToken: Boolean(telegramBotToken),
    hasSmtpPassword: Boolean(smtpPassword),
    hasGmailClientSecret: Boolean(gmailClientSecret),
    hasGmailRefreshToken: Boolean(gmailRefreshToken)
  };
  const health = getNotificationChannelHealth(publicConfigured);
  assert.equal(health.telegram.available, true);
  assert.equal(health.smtp.current, true);
  assert.equal(health.smtp.configured, true);
  assert.equal(health.gmail.current, false);
  assert.equal(health.enabledTelegramEvents, 6);
  assert.equal(health.enabledEmailEvents, 6);

  const audit = JSON.stringify(buildNotificationAuditSummary({
    ...configured,
    gmailClientSecret: "gmail-secret",
    gmailRefreshToken: "gmail-refresh"
  }));
  for (const secret of ["secret-token", "smtp-secret", "gmail-secret", "gmail-refresh"]) {
    assert.equal(audit.includes(secret), false, `audit summary must not include ${secret}`);
  }

  const [overview, form, actions, subnav, navigation, leadSettingsSource, notificationsSource] = await Promise.all([
    readFile("src/app/admin/notifications/page.tsx", "utf8"),
    readFile("src/components/admin/notification-settings-form.tsx", "utf8"),
    readFile("src/lib/settings/notification-settings-actions.ts", "utf8"),
    readFile("src/components/admin/notification-subnav.tsx", "utf8"),
    readFile("src/lib/admin/admin-navigation.ts", "utf8"),
    readFile("src/lib/settings/lead-notification-settings.ts", "utf8"),
    readFile("src/lib/notifications.ts", "utf8")
  ]);
  const gmailSenderStart = notificationsSource.indexOf("async function sendGmailApiEmail");
  const configuredEmailStart = notificationsSource.indexOf("export async function sendConfiguredEmail");
  assert.ok(gmailSenderStart >= 0 && configuredEmailStart > gmailSenderStart);
  const gmailSenderSource = notificationsSource.slice(gmailSenderStart, configuredEmailStart);
  const smtpSenderSource = notificationsSource.slice(configuredEmailStart);

  for (const forbidden of [
    "sendTelegramMessage(",
    "sendConfiguredEmail(",
    "sendTelegramTestNotification(",
    "sendSmtpTestNotification(",
    "sendGmailTestNotification("
  ]) {
    assert.equal(overview.includes(forbidden), false, `notification overview must not call ${forbidden}`);
  }
  for (const label of ["当前邮件通道", "Telegram 状态", "通知事件", "客户沟通规则", "配置健康检查"]) {
    assert.ok(overview.includes(label), `overview must contain ${label}`);
  }
  assert.ok(subnav.includes('{ href: "/admin/notifications", label: "通知概览" }'));
  assert.ok(subnav.includes('aria-current={active ? "page" : undefined}'));
  assert.ok(navigation.includes('href: "/admin/notifications/leads", label: "客户沟通通知规则"'));
  assert.equal((leadSettingsSource.match(/^\s+"[a-z_]+",?$/gm) ?? []).length >= 11, true);
  assert.ok(leadSettingsSource.includes("customer_ticket_created: true"));
  assert.ok(leadSettingsSource.includes("customer_ticket_reply: true"));
  assert.ok(form.includes('name="adminNotificationEmail"'));
  assert.ok(form.includes('telegram: "notifyNewProductReview"'));
  assert.ok(form.includes('email: "emailNotifyNewProductReview"'));
  assert.ok(form.includes('通知事件设置中的“客户沟通消息”'));
  assert.equal(form.includes('“新访客留言”在通知事件矩阵中'), false);
  assert.equal((form.match(/label: "(?:新订单|客户沟通消息|新用户注册|新商品评价|订单状态变化|支付状态变化|发货 \/ 履约更新)"/g) ?? []).length, 7);
  assert.ok(form.includes("<details"));
  assert.equal(/<details[^>]+(?:open|defaultOpen)/.test(form), false);

  assert.ok(actions.includes('getChannelEnablementError("telegram"'));
  assert.ok(actions.includes('getChannelEnablementError("smtp"'));
  assert.ok(actions.includes('getChannelEnablementError("gmail"'));
  assert.ok(actions.includes('readString(formData.get("adminNotificationEmail"))'));
  assert.ok(actions.includes("notifyNewProductReview: readBoolean"));
  assert.ok(actions.includes("emailNotifyNewProductReview: readBoolean"));
  assert.equal(/writeAuditLog\(\{[\s\S]*?after:\s*settings[\s\S]*?\}\)/.test(actions), false);
  assert.ok(gmailSenderSource.includes("message.from || settings.gmailSenderEmail"));
  assert.equal(gmailSenderSource.includes("formatFromAddress(settings)"), false);
  assert.equal(gmailSenderSource.includes("emailFromAddress"), false);
  assert.equal(gmailSenderSource.includes("smtpUser"), false);
  assert.ok(smtpSenderSource.includes("const smtpFrom = formatFromAddress(settings) || undefined"));
  assert.ok(smtpSenderSource.includes("message.from || smtpFrom || settings.smtpUser || undefined"));
  assert.equal(smtpSenderSource.includes("message.from || settings.gmailSenderEmail"), false);

  console.log("Admin notification workspace checks passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
