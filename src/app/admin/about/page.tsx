import { AdminShell } from "@/components/admin-shell";
import { AboutMapSettingsForm } from "@/components/admin/about-map-settings-form";
import { AboutPageSettingsForm } from "@/components/admin/about-page-settings-form";
import {
  defaultAboutPageSettings,
  getAboutMapSettings,
  getAboutPageSettings
} from "@/lib/settings/about-settings";

export default async function AdminAboutPage() {
  const [mapSettings, pageSettings] = await Promise.all([
    getAboutMapSettings(),
    getAboutPageSettings()
  ]);

  return (
    <AdminShell
      title="关于我们"
      description="使用固定模板管理 About Us 的內容、圖片、SEO 與地圖設定。"
    >
      <div className="space-y-8">
        <AboutPageSettingsForm settings={pageSettings ?? defaultAboutPageSettings} />
        <div className="border-t pt-8">
          <AboutMapSettingsForm settings={mapSettings} />
        </div>
      </div>
    </AdminShell>
  );
}
