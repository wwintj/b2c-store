import { AdminShell } from "@/components/admin-shell";
import { TelegramNotificationForm } from "@/components/admin/notification-settings-form";
import { NotificationSubnav } from "@/components/admin/notification-subnav";
import {
  getNotificationSettings,
  maskTelegramToken,
  toPublicNotificationSettings
} from "@/lib/settings/notification-settings";

export default async function AdminTelegramNotificationsPage() {
  const settings = await getNotificationSettings();

  return (
    <AdminShell
      title="Telegram 通知"
      description="独立配置 Telegram Bot Token、Chat ID，并发送 Telegram 测试通知。"
      callbackUrl="/admin/notifications/telegram"
    >
      <NotificationSubnav />
      <TelegramNotificationForm
        settings={toPublicNotificationSettings(settings)}
        maskedToken={maskTelegramToken(settings.telegramBotToken)}
      />
    </AdminShell>
  );
}
