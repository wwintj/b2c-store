import { AdminShell } from "@/components/admin-shell";
import { SiteSettingsForm } from "@/components/admin/site-settings-form";
import { getSiteSettings } from "@/lib/settings/site-settings";

export default async function AdminSettingsPage() {
  const settings = await getSiteSettings();

  return (
    <AdminShell title="系统设置" description="管理前台和后台基础显示设置。">
      <SiteSettingsForm
        frontendSiteName={settings.frontendSiteName}
        adminSiteName={settings.adminSiteName}
        headerNavigationItems={settings.headerNavigationItems}
      />
    </AdminShell>
  );
}
