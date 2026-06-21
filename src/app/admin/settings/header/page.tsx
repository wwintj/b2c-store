import { AdminShell } from "@/components/admin-shell";
import { HeaderNavigationSettingsForm } from "@/components/admin/site-settings-form";
import { getSiteSettings } from "@/lib/settings/site-settings";

export default async function AdminHeaderSettingsPage() {
  const settings = await getSiteSettings();

  return (
    <AdminShell title="Header 导航" description="管理前台顶部导航菜单和链接排序。">
      <HeaderNavigationSettingsForm headerNavigationItems={settings.headerNavigationItems} headerBranding={settings.headerBranding} />
    </AdminShell>
  );
}
