import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { GoogleIntegrationsSettingsForm } from "@/components/admin/google-integrations-settings-form";
import { SeoSettingsForm } from "@/components/admin/seo-settings-form";
import { SeoLiveChecksPanel } from "@/components/admin/seo-live-checks-panel";
import { SeoReadinessDashboard } from "@/components/admin/seo-readiness-dashboard";
import { buildSeoReadinessDashboard } from "@/lib/admin/seo-readiness";
import { getSeoSettings } from "@/lib/seo/seo-settings";
import { getSearchEngineSubmissionSettings } from "@/lib/seo/search-engine-submission-settings";
import { getCookieConsentSettings } from "@/lib/settings/cookie-consent-settings";
import { getGoogleIntegrationsSettings } from "@/lib/settings/google-integrations-settings";
import { getLegalPagesSettings } from "@/lib/settings/legal-pages-settings";

export default async function AdminSeoSettingsPage() {
  const [settings, googleSettings, cookieSettings, legalSettings, searchSettings] = await Promise.all([
    getSeoSettings(),
    getGoogleIntegrationsSettings(),
    getCookieConsentSettings(),
    getLegalPagesSettings(),
    getSearchEngineSubmissionSettings()
  ]);
  const readinessDashboard = buildSeoReadinessDashboard({
    seo: settings,
    google: googleSettings,
    cookie: cookieSettings,
    legal: legalSettings,
    search: searchSettings
  });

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
        <SeoReadinessDashboard dashboard={readinessDashboard} />
        <SeoLiveChecksPanel />
        <div id="seo-settings" className="scroll-mt-6">
          <SeoSettingsForm settings={settings} />
        </div>
        <div id="google-integrations" className="scroll-mt-6">
          <GoogleIntegrationsSettingsForm settings={googleSettings} />
        </div>
      </div>
    </AdminShell>
  );
}
