import { AdminShell } from "@/components/admin-shell";
import { CookieConsentSettingsForm } from "@/components/admin/cookie-consent-settings-form";
import { LegalComplianceSubnav } from "@/components/admin/legal-compliance-subnav";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { getCookieConsentSettings } from "@/lib/settings/cookie-consent-settings";

export default async function LegalCookieConsentPage() {
  await requireSuperAdmin("/admin/content/legal/cookie-consent");
  const settings = await getCookieConsentSettings();

  return (
    <AdminShell
      title="Cookie 同意设置"
      description="配置前台 Cookie 提示、偏好管理、同意版本，以及分析和营销 Cookie 的加载规则。"
      callbackUrl="/admin/content/legal/cookie-consent"
    >
      <div className="space-y-6">
        <LegalComplianceSubnav />
        <CookieConsentSettingsForm settings={settings} />
      </div>
    </AdminShell>
  );
}
