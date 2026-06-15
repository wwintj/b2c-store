import { AdminShell } from "@/components/admin-shell";
import {
  NotificationEventsForm,
  NotificationSubnav
} from "@/components/admin/notification-settings-form";
import {
  getNotificationSettings,
  toPublicNotificationSettings
} from "@/lib/settings/notification-settings";

export default async function AdminNotificationEventsPage() {
  const settings = await getNotificationSettings();

  return (
    <AdminShell
      title="通知事件設置"
      description="按 Telegram 和郵件分別管理新訂單、留言、註冊、狀態變化和履約更新事件。"
      callbackUrl="/admin/notifications/events"
    >
      <NotificationSubnav />
      <NotificationEventsForm settings={toPublicNotificationSettings(settings)} />
    </AdminShell>
  );
}
