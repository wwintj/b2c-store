import { AdminShell } from "@/components/admin-shell";
import { HomeSettingsForm } from "@/components/admin/site-settings-form";
import { getSiteSettings } from "@/lib/settings/site-settings";

export default async function AdminHomeSettingsPage() {
  const settings = await getSiteSettings();

  return (
    <AdminShell title="首页设置" description="管理首页专属 SEO 与展示 metadata。">
      <HomeSettingsForm homeSeoSettings={settings.homeSeoSettings} />
    </AdminShell>
  );
}
