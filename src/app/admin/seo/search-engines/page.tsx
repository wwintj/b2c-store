import { AdminShell } from "@/components/admin-shell";
import { SearchConsoleSettingsForm } from "@/components/admin/google-integration-section-forms";
import { SearchEngineSubmissionForm } from "@/components/admin/search-engine-submission-form";
import { SeoSubnav } from "@/components/admin/seo-subnav";
import { getSeoSettings } from "@/lib/seo/seo-settings";
import { getSearchEngineSubmissionSettings } from "@/lib/seo/search-engine-submission-settings";
import { getGoogleIntegrationsSettings } from "@/lib/settings/google-integrations-settings";

export default async function AdminSearchEnginesPage() {
  const [settings, seoSettings, googleSettings] = await Promise.all([
    getSearchEngineSubmissionSettings(),
    getSeoSettings(),
    getGoogleIntegrationsSettings()
  ]);
  const siteUrl = seoSettings.siteUrl.replace(/\/+$/g, "");

  return (
    <AdminShell
      title="搜索引擎"
      description="管理 Google、Bing、Yandex、百度验证，以及 IndexNow 手动 URL 提交。"
      callbackUrl="/admin/seo/search-engines"
    >
      <div className="space-y-6">
        <SeoSubnav active="search" />
        <SearchConsoleSettingsForm settings={googleSettings} />
        <SearchEngineSubmissionForm settings={settings} siteUrl={siteUrl} />
      </div>
    </AdminShell>
  );
}
