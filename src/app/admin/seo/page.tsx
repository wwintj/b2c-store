import Link from "next/link";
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
      <div className="mb-6 flex flex-wrap gap-3">
        <Link href="/admin/seo/check" className="rounded-md border px-4 py-2 text-sm hover:bg-muted">
          SEO 檢查
        </Link>
      </div>
      <SeoSettingsForm settings={settings} />
    </AdminShell>
  );
}
