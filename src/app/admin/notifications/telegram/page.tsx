import { AdminShell } from "@/components/admin-shell";
import {
  NotificationSubnav,
  TelegramNotificationForm
} from "@/components/admin/notification-settings-form";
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
      description="獨立配置 Telegram Bot Token、Chat ID，並發送 Telegram 測試通知。"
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
