import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { NotificationSubnav } from "@/components/admin/notification-settings-form";
import {
  getNotificationSettings,
  toPublicNotificationSettings
} from "@/lib/settings/notification-settings";
import { getLeadNotificationSettings } from "@/lib/settings/lead-notification-settings";

function statusText(enabled: boolean) {
  return enabled ? "已啟用" : "未啟用";
}

function configText(configured: boolean) {
  return configured ? "已配置" : "未配置";
}

export default async function AdminNotificationsPage() {
  const [notificationSettings, leadSettings] = await Promise.all([
    getNotificationSettings(),
    getLeadNotificationSettings()
  ]);
  const settings = toPublicNotificationSettings(notificationSettings);
  const cards = [
    {
      title: "Telegram 通知",
      href: "/admin/notifications/telegram",
      enabled: settings.telegramEnabled,
      configured: settings.hasTelegramBotToken && Boolean(settings.telegramChatId),
      description: "配置 Bot Token、Chat ID，並發送 Telegram 測試通知。"
    },
    {
      title: "SMTP 通知",
      href: "/admin/notifications/smtp",
      enabled: settings.emailEnabled && settings.emailProvider === "smtp",
      configured: Boolean(settings.smtpHost && settings.smtpUser && settings.hasSmtpPassword),
      description: "配置 SMTP / Gmail App Password 郵件通道。"
    },
    {
      title: "Gmail API 通知",
      href: "/admin/notifications/gmail",
      enabled: settings.emailEnabled && settings.emailProvider === "gmail_api",
      configured: Boolean(
        settings.gmailClientId &&
          settings.hasGmailClientSecret &&
          settings.hasGmailRefreshToken &&
          settings.gmailSenderEmail
      ),
      description: "配置 Gmail API OAuth 郵件通道。"
    },
    {
      title: "通知事件设置",
      href: "/admin/notifications/events",
      enabled: true,
      configured: true,
      description: "按 Telegram 和郵件分別管理新訂單、留言、訂單狀態等事件開關。"
    },
    {
      title: "询盘通知规则",
      href: "/admin/notifications/leads",
      enabled: leadSettings.enabled,
      configured: true,
      description: "管理新詢盤、高優先級、狀態變化和跟進記錄等詢盤通知規則。"
    }
  ];

  return (
    <AdminShell
      title="通知管理"
      description="分通道管理 Telegram、SMTP、Gmail API，以及通知事件開關。"
      callbackUrl="/admin/notifications"
    >
      <NotificationSubnav />
      <div className="grid gap-4 md:grid-cols-2">
        {cards.map((card) => (
          <section key={card.href} className="rounded-md border bg-card p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">{card.title}</h2>
                <p className="mt-2 text-sm text-muted-foreground">{card.description}</p>
              </div>
              <span className={card.enabled ? "text-sm text-emerald-600" : "text-sm text-muted-foreground"}>
                {statusText(card.enabled)}
              </span>
            </div>
            <div className="mt-4 text-sm text-muted-foreground">
              配置：{configText(card.configured)}
            </div>
            <Link
              href={card.href}
              className="mt-5 inline-flex rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              進入設置
            </Link>
          </section>
        ))}
      </div>
    </AdminShell>
  );
}
