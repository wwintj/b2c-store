import { AdminShell } from "@/components/admin-shell";
import { SmtpNotificationForm } from "@/components/admin/notification-settings-form";
import { NotificationSubnav } from "@/components/admin/notification-subnav";
import {
  getNotificationSettings,
  toPublicNotificationSettings
} from "@/lib/settings/notification-settings";

export default async function AdminSmtpNotificationsPage() {
  const settings = await getNotificationSettings();

  return (
    <AdminShell
      title="SMTP 通知"
      description="独立配置 SMTP / Gmail App Password 邮件通知，并发送 SMTP 测试邮件。"
      callbackUrl="/admin/notifications/smtp"
    >
      <NotificationSubnav />
      <SmtpNotificationForm settings={toPublicNotificationSettings(settings)} />
    </AdminShell>
  );
}
