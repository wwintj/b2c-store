import { AdminShell } from "@/components/admin-shell";
import { ProductStructuredDataSettingsForm } from "@/components/admin/google-integration-section-forms";
import {
  FaqSeoSettingsForm,
  HomepageSeoSettingsForm,
  SeoCrawlSettingsForm,
  SeoCoreSettingsForm,
  SeoSitemapSettingsForm
} from "@/components/admin/seo-settings-sections";
import { SeoSubnav } from "@/components/admin/seo-subnav";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { getSeoSettings } from "@/lib/seo/seo-settings";
import { getGoogleIntegrationsSettings } from "@/lib/settings/google-integrations-settings";
import { getAiLocalizationSettings } from "@/lib/settings/ai-localization-settings";

export default async function AdminSeoSettingsPage() {
  await requireSuperAdmin("/admin/seo/settings");
  const [settings, googleSettings, aiSettings] = await Promise.all([
    getSeoSettings(),
    getGoogleIntegrationsSettings(),
    getAiLocalizationSettings()
  ]);

  return (
    <AdminShell
      title="站点 SEO 设置"
      description="管理站点元数据、结构化数据、Sitemap、Robots、Noindex 和高级抓取规则。"
      callbackUrl="/admin/seo/settings"
    >
      <div className="space-y-6">
        <SeoSubnav active="settings" />
        <SeoCoreSettingsForm settings={settings} />
        <HomepageSeoSettingsForm
          settings={settings}
          aiStatus={{
            enabled: aiSettings.deepseek.enabled,
            hasApiKey: Boolean(aiSettings.deepseek.apiKey),
            model: aiSettings.deepseek.model
          }}
        />
        <FaqSeoSettingsForm settings={settings} />
        <ProductStructuredDataSettingsForm settings={googleSettings} />
        <SeoSitemapSettingsForm settings={settings} />
        <details className="rounded-xl border bg-card">
          <summary className="cursor-pointer px-5 py-4 text-lg font-semibold">
            高级抓取、Robots 与 Noindex 设置
          </summary>
          <p className="border-t px-5 pt-4 text-sm text-amber-700">
            错误规则可能阻止搜索引擎抓取或收录页面，请确认路径后再保存。
          </p>
          <SeoCrawlSettingsForm settings={settings} />
        </details>
      </div>
    </AdminShell>
  );
}
