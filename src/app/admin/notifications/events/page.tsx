import { AdminShell } from "@/components/admin-shell";
import { NotificationEventsForm } from "@/components/admin/notification-settings-form";
import { NotificationSubnav } from "@/components/admin/notification-subnav";
import {
  getNotificationSettings,
  toPublicNotificationSettings
} from "@/lib/settings/notification-settings";

export default async function AdminNotificationEventsPage() {
  const settings = await getNotificationSettings();

  return (
    <AdminShell
      title="通知事件设置"
      description="横向管理 Telegram 与邮件的七类基础通知事件。"
      callbackUrl="/admin/notifications/events"
    >
      <NotificationSubnav />
      <NotificationEventsForm settings={toPublicNotificationSettings(settings)} />
    </AdminShell>
  );
}
