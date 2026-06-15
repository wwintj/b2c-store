import { AdminShell } from "@/components/admin-shell";
import {
  NotificationSubnav,
  SmtpNotificationForm
} from "@/components/admin/notification-settings-form";
import {
  getNotificationSettings,
  toPublicNotificationSettings
} from "@/lib/settings/notification-settings";

export default async function AdminSmtpNotificationsPage() {
  const settings = await getNotificationSettings();

  return (
    <AdminShell
      title="SMTP 通知"
      description="獨立配置 SMTP / Gmail App Password 郵件通知，並發送 SMTP 測試郵件。"
      callbackUrl="/admin/notifications/smtp"
    >
      <NotificationSubnav />
      <SmtpNotificationForm settings={toPublicNotificationSettings(settings)} />
    </AdminShell>
  );
}
