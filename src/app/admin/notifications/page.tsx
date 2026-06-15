import { AdminShell } from "@/components/admin-shell";
import { NotificationSettingsForm } from "@/components/admin/notification-settings-form";
import {
  getNotificationSettings,
  maskTelegramToken,
  toPublicNotificationSettings
} from "@/lib/settings/notification-settings";

export default async function AdminNotificationsPage() {
  const settings = await getNotificationSettings();
  const publicSettings = toPublicNotificationSettings(settings);

  return (
    <AdminShell
      title="通知管理"
      description="配置 Telegram 通知、通知事件開關，以及後續郵件與 Telegram 雙通道提醒。"
      callbackUrl="/admin/notifications"
    >
      <NotificationSettingsForm
        settings={publicSettings}
        maskedToken={maskTelegramToken(settings.telegramBotToken)}
      />
    </AdminShell>
  );
}
