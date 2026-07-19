import { AdminShell } from "@/components/admin-shell";
import { AiLocalizationSettingsForm } from "@/components/admin/ai-localization-settings-form";
import { getAiLocalizationSettings, toPublicAiLocalizationSettings } from "@/lib/settings/ai-localization-settings";

export default async function AdminAiLocalizationPage() {
  const settings = await getAiLocalizationSettings();

  return (
    <AdminShell
      title="AI Localization"
      description="配置并测试 DeepSeek，用于为 Blog、产品和分类生成多语言草稿与 SEO 字段。"
      callbackUrl="/admin/seo/ai-localization"
    >
      <AiLocalizationSettingsForm settings={toPublicAiLocalizationSettings(settings)} />
    </AdminShell>
  );
}
