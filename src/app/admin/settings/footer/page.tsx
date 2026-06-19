import { AdminShell } from "@/components/admin-shell";
import { FooterSettingsForm } from "@/components/admin/site-settings-form";
import { getSiteSettings } from "@/lib/settings/site-settings";

export default async function AdminFooterSettingsPage() {
  const settings = await getSiteSettings();

  return (
    <AdminShell title="Footer 页脚" description="管理前台页脚栏目、链接和多语言内容。">
      <FooterSettingsForm footerSettings={settings.footerSettings} />
    </AdminShell>
  );
}
