import { AdminShell } from "@/components/admin-shell";
import { GmailNotificationForm } from "@/components/admin/notification-settings-form";
import { NotificationSubnav } from "@/components/admin/notification-subnav";
import {
  getNotificationSettings,
  toPublicNotificationSettings
} from "@/lib/settings/notification-settings";

export default async function AdminGmailNotificationsPage() {
  const settings = await getNotificationSettings();

  return (
    <AdminShell
      title="Gmail API 通知"
      description="独立配置 Gmail API OAuth 邮件通知。当前支持手动填写 Refresh Token。"
      callbackUrl="/admin/notifications/gmail"
    >
      <NotificationSubnav />
      <GmailNotificationForm settings={toPublicNotificationSettings(settings)} />
    </AdminShell>
  );
}
