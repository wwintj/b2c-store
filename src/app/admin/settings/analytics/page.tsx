import { AdminShell } from "@/components/admin-shell";
import { AnalyticsSettingsForm } from "@/components/admin/google-integration-section-forms";
import { getGoogleIntegrationsSettings } from "@/lib/settings/google-integrations-settings";

export default async function AdminAnalyticsSettingsPage() {
  const settings = await getGoogleIntegrationsSettings();

  return (
    <AdminShell
      title="数据统计与集成"
      description="管理可选的 GA4 数据统计能力。此设置与 SEO 健康评分相互独立。"
      callbackUrl="/admin/settings/analytics"
    >
      <AnalyticsSettingsForm settings={settings} />
    </AdminShell>
  );
}
