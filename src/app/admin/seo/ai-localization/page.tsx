import { AdminShell } from "@/components/admin-shell";
import { AiLocalizationSettingsForm } from "@/components/admin/ai-localization-settings-form";
import { getAiLocalizationSettings, toPublicAiLocalizationSettings } from "@/lib/settings/ai-localization-settings";

export default async function AdminAiLocalizationPage() {
  const settings = await getAiLocalizationSettings();

  return (
    <AdminShell
      title="AI 多语言与 SEO 生成"
      description="配置并测试 DeepSeek，用于为 Blog、产品、分类、媒体 SEO 和邮件订阅文案生成多语言草稿。此功能属于内容生产，不属于 SEO 基础设置。"
      callbackUrl="/admin/seo/ai-localization"
    >
      <AiLocalizationSettingsForm settings={toPublicAiLocalizationSettings(settings)} />
    </AdminShell>
  );
}
