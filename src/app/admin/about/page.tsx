import { AdminShell } from "@/components/admin-shell";
import { AboutMapSettingsForm } from "@/components/admin/about-map-settings-form";
import { getAboutMapSettings } from "@/lib/settings/about-settings";

export default async function AdminAboutPage() {
  const settings = await getAboutMapSettings();

  return (
    <AdminShell
      title="關於我們"
      description="管理前端關於我們頁面的地圖顯示、地址與導航設定。"
    >
      <AboutMapSettingsForm settings={settings} />
    </AdminShell>
  );
}
