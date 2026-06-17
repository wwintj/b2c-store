import { AdminShell } from "@/components/admin-shell";
import { SeoSettingsForm } from "@/components/admin/seo-settings-form";
import { getSeoSettings } from "@/lib/seo/seo-settings";

export default async function AdminSeoSettingsPage() {
  const settings = await getSeoSettings();

  return (
    <AdminShell
      title="SEO 設置"
      description="配置站點主域名、基礎 metadata、sitemap、robots.txt 和 noindex 規則。"
      callbackUrl="/admin/seo"
    >
      <SeoSettingsForm settings={settings} />
    </AdminShell>
  );
}
