import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { GoogleIntegrationsSettingsForm } from "@/components/admin/google-integrations-settings-form";
import { SeoSettingsForm } from "@/components/admin/seo-settings-form";
import { getSeoSettings } from "@/lib/seo/seo-settings";
import { getGoogleIntegrationsSettings } from "@/lib/settings/google-integrations-settings";

export default async function AdminSeoSettingsPage() {
  const [settings, googleSettings] = await Promise.all([getSeoSettings(), getGoogleIntegrationsSettings()]);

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
        <Link href="/admin/seo/url-lifecycle" className="rounded-md border px-4 py-2 text-sm hover:bg-muted">
          URL Lifecycle
        </Link>
        <Link href="/admin/seo/search-engines" className="rounded-md border px-4 py-2 text-sm hover:bg-muted">
          Search Engines
        </Link>
        <Link href="/admin/seo/cookie-consent" className="rounded-md border px-4 py-2 text-sm hover:bg-muted">
          Cookie Consent
        </Link>
      </div>
      <div className="space-y-8">
        <SeoSettingsForm settings={settings} />
        <GoogleIntegrationsSettingsForm settings={googleSettings} />
      </div>
    </AdminShell>
  );
}
