import { AdminShell } from "@/components/admin-shell";
import { SiteSettingsForm } from "@/components/admin/site-settings-form";
import { getSiteSettings } from "@/lib/settings/site-settings";

export default async function AdminSettingsPage() {
  const settings = await getSiteSettings();

  return (
    <AdminShell title="首頁選單設定" description="管理前台標題、後台標題、首頁 SEO、頁腳與 Header 導航。">
      <SiteSettingsForm
        frontendSiteName={settings.frontendSiteName}
        adminSiteName={settings.adminSiteName}
        headerNavigationItems={settings.headerNavigationItems}
        productsPerPage={settings.productsPerPage}
        homeSeoSettings={settings.homeSeoSettings}
        footerSettings={settings.footerSettings}
      />
    </AdminShell>
  );
}
