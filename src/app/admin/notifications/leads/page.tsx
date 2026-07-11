import { AdminShell } from "@/components/admin-shell";
import {
  LeadNotificationSettingsForm,
  NotificationSubnav
} from "@/components/admin/notification-settings-form";
import { getLeadNotificationSettings } from "@/lib/settings/lead-notification-settings";

export default async function AdminLeadNotificationSettingsPage() {
  const settings = await getLeadNotificationSettings();

  return (
    <AdminShell
      title="询盘通知规则"
      description="配置访客留言和询盘处理过程中的通知事件。当前版本只保存规则，不实际发送 Telegram 或 Email。"
      callbackUrl="/admin/notifications/leads"
    >
      <NotificationSubnav />
      <LeadNotificationSettingsForm settings={settings} />
    </AdminShell>
  );
}
