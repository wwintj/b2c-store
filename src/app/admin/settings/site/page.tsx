import { AdminShell } from "@/components/admin-shell";
import { SiteBasicsSettingsForm } from "@/components/admin/site-settings-form";
import { getSiteSettings } from "@/lib/settings/site-settings";

export default async function AdminSiteSettingsPage() {
  const settings = await getSiteSettings();

  return (
    <AdminShell title="基础设置" description="管理全站通用名称、联系信息和基础展示参数。">
      <SiteBasicsSettingsForm
        frontendSiteName={settings.frontendSiteName}
        adminSiteName={settings.adminSiteName}
        siteTimeZone={settings.siteTimeZone}
        productsPerPage={settings.productsPerPage}
        footerSettings={settings.footerSettings}
      />
    </AdminShell>
  );
}
