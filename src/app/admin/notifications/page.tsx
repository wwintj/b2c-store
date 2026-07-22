import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { NotificationSubnav } from "@/components/admin/notification-subnav";
import { getNotificationChannelHealth } from "@/lib/settings/notification-health";
import { getNotificationSettings, toPublicNotificationSettings } from "@/lib/settings/notification-settings";
import { getLeadNotificationSettings, leadNotificationEventKeys } from "@/lib/settings/lead-notification-settings";

function SummaryCard({ title, value, detail }: { title: string; value: string; detail: string }) {
  return (
    <section className="rounded-xl border bg-card p-3">
      <p className="text-sm text-muted-foreground">{title}</p>
      <p className="mt-1 text-xl font-semibold">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
    </section>
  );
}

function StatusCard({
  title,
  href,
  configuration,
  runtime,
  description
}: {
  title: string;
  href: string;
  configuration: string;
  runtime: string;
  description: string;
}) {
  return (
    <section className="rounded-xl border bg-card p-4">
      <h2 className="font-semibold">{title}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{description}</p>
      <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-md bg-muted/40 p-2"><dt className="text-xs text-muted-foreground">配置</dt><dd className="mt-1 font-medium">{configuration}</dd></div>
        <div className="rounded-md bg-muted/40 p-2"><dt className="text-xs text-muted-foreground">状态</dt><dd className="mt-1 font-medium">{runtime}</dd></div>
      </dl>
      <Link href={href} className="mt-4 inline-flex rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted">进入设置</Link>
    </section>
  );
}

export default async function AdminNotificationsPage() {
  const [notificationSettings, leadSettings] = await Promise.all([
    getNotificationSettings(),
    getLeadNotificationSettings()
  ]);
  const settings = toPublicNotificationSettings(notificationSettings);
  const health = getNotificationChannelHealth(settings, leadSettings);
  const enabledLeadRules = leadNotificationEventKeys.filter((key) => leadSettings.events[key]).length;
  const activeCommunicationRule = leadSettings.enabled && enabledLeadRules > 0;

  return (
    <AdminShell
      title="通知管理"
      description="查看当前通知通道、事件规则和配置健康状态。概览只读取已保存配置，不会自动发送测试通知。"
      callbackUrl="/admin/notifications"
    >
      <NotificationSubnav />
      <div className="space-y-6">
        <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <SummaryCard title="当前邮件通道" value={health.currentEmailLabel} detail={`管理员收件人：${health.recipientCount} 个`} />
          <SummaryCard title="Telegram 状态" value={health.telegram.runtimeLabel} detail={`配置：${health.telegram.configurationLabel}`} />
          <SummaryCard title="通知事件" value={`Telegram ${health.enabledTelegramEvents} / 7`} detail={`邮件 ${health.enabledEmailEvents} / 7`} />
          <SummaryCard title="客户沟通规则" value={`已启用 ${enabledLeadRules} / 11`} detail={leadSettings.enabled ? "总开关已开启" : "总开关已关闭"} />
        </section>

        <section className="rounded-xl border bg-card p-4">
          <h2 className="font-semibold">配置健康检查</h2>
          {health.issues.length ? (
            <ul className="mt-3 space-y-2">
              {health.issues.map((issue) => (
                <li key={issue} className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">需要注意：{issue}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">正常：当前未发现通知配置问题。</p>
          )}
        </section>

        <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <StatusCard title="Telegram" href="/admin/notifications/telegram" configuration={health.telegram.configurationLabel} runtime={health.telegram.runtimeLabel} description="管理员即时消息通知通道。" />
          <StatusCard title="SMTP" href="/admin/notifications/smtp" configuration={health.smtp.configurationLabel} runtime={health.smtp.runtimeLabel} description="SMTP 或 Gmail App Password 邮件通道。" />
          <StatusCard title="Gmail API" href="/admin/notifications/gmail" configuration={health.gmail.configurationLabel} runtime={health.gmail.runtimeLabel} description="Google OAuth 邮件通道。" />
          <StatusCard title="通知事件设置" href="/admin/notifications/events" configuration="7 类基础事件" runtime="可预先配置" description="横向比较 Telegram 与邮件事件开关。" />
          <StatusCard title="客户沟通通知规则" href="/admin/notifications/leads" configuration={`${enabledLeadRules} / 11`} runtime={activeCommunicationRule ? "已启用" : leadSettings.enabled ? "配置不完整" : "已配置未启用"} description="分别控制访客询盘、客户工单与后台处理通知。" />
        </section>
      </div>
    </AdminShell>
  );
}
