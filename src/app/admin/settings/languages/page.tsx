import { AdminShell } from "@/components/admin-shell";
import { SiteLanguageSettingsForm } from "@/components/admin/site-language-settings-form";
import { getSiteLanguageSettings } from "@/lib/settings/site-language-settings";

export default async function AdminLanguageSettingsPage() {
  const settings = await getSiteLanguageSettings();
  return (
    <AdminShell title="语言设置" description="配置当前站点前台启用的语言和默认语言。" callbackUrl="/admin/settings/languages">
      <SiteLanguageSettingsForm settings={settings} />
    </AdminShell>
  );
}
