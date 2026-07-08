import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { CookieConsentSettingsForm } from "@/components/admin/cookie-consent-settings-form";
import { getCookieConsentSettings } from "@/lib/settings/cookie-consent-settings";

export default async function AdminCookieConsentPage() {
  const settings = await getCookieConsentSettings();

  return (
    <AdminShell
      title="Cookie Consent"
      description="配置前台 Cookie 提示、偏好管理，以及 GA4 等分析脚本的同意加载规则。"
      callbackUrl="/admin/seo/cookie-consent"
    >
      <div className="mb-6 flex flex-wrap gap-3">
        <Link href="/admin/seo" className="rounded-md border px-4 py-2 text-sm hover:bg-muted">
          返回 SEO 設置
        </Link>
        <Link href="/admin/seo/search-engines" className="rounded-md border px-4 py-2 text-sm hover:bg-muted">
          Search Engines
        </Link>
        <Link href="/admin/seo/url-lifecycle" className="rounded-md border px-4 py-2 text-sm hover:bg-muted">
          URL Lifecycle
        </Link>
      </div>
      <CookieConsentSettingsForm settings={settings} />
    </AdminShell>
  );
}
