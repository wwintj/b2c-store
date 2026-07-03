import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { SearchEngineSubmissionForm } from "@/components/admin/search-engine-submission-form";
import { getSeoSettings } from "@/lib/seo/seo-settings";
import { getSearchEngineSubmissionSettings } from "@/lib/seo/search-engine-submission-settings";

export default async function AdminSearchEnginesPage() {
  const [settings, seoSettings] = await Promise.all([
    getSearchEngineSubmissionSettings(),
    getSeoSettings()
  ]);
  const siteUrl = seoSettings.siteUrl.replace(/\/+$/g, "");

  return (
    <AdminShell
      title="Search Engines"
      description="配置 Bing、Yandex、百度驗證，並通過 IndexNow 手動提交站內 URL。"
      callbackUrl="/admin/seo/search-engines"
    >
      <div className="mb-6 flex flex-wrap gap-3">
        <Link href="/admin/seo" className="rounded-md border px-4 py-2 text-sm hover:bg-muted">
          返回 SEO 設置
        </Link>
        <Link href="/admin/seo/url-lifecycle" className="rounded-md border px-4 py-2 text-sm hover:bg-muted">
          URL Lifecycle
        </Link>
      </div>
      <SearchEngineSubmissionForm settings={settings} siteUrl={siteUrl} />
    </AdminShell>
  );
}
