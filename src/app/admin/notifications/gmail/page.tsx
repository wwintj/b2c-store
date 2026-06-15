import { AdminShell } from "@/components/admin-shell";
import {
  GmailNotificationForm,
  NotificationSubnav
} from "@/components/admin/notification-settings-form";
import {
  getNotificationSettings,
  toPublicNotificationSettings
} from "@/lib/settings/notification-settings";

export default async function AdminGmailNotificationsPage() {
  const settings = await getNotificationSettings();

  return (
    <AdminShell
      title="Gmail API 通知"
      description="獨立配置 Gmail API OAuth 郵件通知。當前支持手動填寫 Refresh Token。"
      callbackUrl="/admin/notifications/gmail"
    >
      <NotificationSubnav />
      <GmailNotificationForm settings={toPublicNotificationSettings(settings)} />
    </AdminShell>
  );
}
