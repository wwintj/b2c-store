import { AdminShell } from "@/components/admin-shell";
import { AiLocalizationSettingsForm } from "@/components/admin/ai-localization-settings-form";
import {
  getAiLocalizationSettings,
  toPublicAiLocalizationSettings
} from "@/lib/settings/ai-localization-settings";

export default async function AdminAiContentSettingsPage() {
  const settings = await getAiLocalizationSettings();

  return (
    <AdminShell
      title="AI 内容生成设置"
      description="配置全站 AI 内容生成服务，用于产品、博客、分类、媒体 SEO 和邮件订阅等模块的多语言文案与 SEO 草稿生成。"
      callbackUrl="/admin/settings/ai-content"
    >
      <AiLocalizationSettingsForm settings={toPublicAiLocalizationSettings(settings)} />
    </AdminShell>
  );
}
