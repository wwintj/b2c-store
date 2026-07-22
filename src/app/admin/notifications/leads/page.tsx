import { AdminShell } from "@/components/admin-shell";
import { LeadNotificationSettingsForm } from "@/components/admin/notification-settings-form";
import { NotificationSubnav } from "@/components/admin/notification-subnav";
import { getNotificationChannelHealth } from "@/lib/settings/notification-health";
import { getNotificationSettings, toPublicNotificationSettings } from "@/lib/settings/notification-settings";
import { getLeadNotificationSettings } from "@/lib/settings/lead-notification-settings";

export default async function AdminLeadNotificationSettingsPage() {
  const [settings, notificationSettings] = await Promise.all([
    getLeadNotificationSettings(),
    getNotificationSettings()
  ]);
  const publicSettings = toPublicNotificationSettings(notificationSettings);
  const health = getNotificationChannelHealth(publicSettings, settings);

  return (
    <AdminShell
      title="客户沟通通知规则"
      description="分别控制访客留言、产品咨询、客户新工单、客户回复以及后台处理过程通知。"
      callbackUrl="/admin/notifications/leads"
    >
      <NotificationSubnav />
      <LeadNotificationSettingsForm settings={settings} notificationSettings={publicSettings} health={health} />
    </AdminShell>
  );
}
