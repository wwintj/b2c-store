import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { SiteLanguageSettingsForm } from "@/components/admin/site-language-settings-form";
import { getSiteLanguageSettings } from "@/lib/settings/site-language-settings";

export default async function AdminLanguageSettingsPage() {
  const settings = await getSiteLanguageSettings();
  return (
    <AdminShell title="语言设置" description="配置当前站点前台启用的语言和默认语言。" callbackUrl="/admin/settings/languages">
      <div className="space-y-5">
        <div className="flex flex-col gap-3 rounded-md border bg-card p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-medium">AI 多语言草稿</p>
            <p className="mt-1 text-muted-foreground">AI 多语言草稿由“AI 内容生成”统一配置。</p>
          </div>
          <Link href="/admin/settings/ai-content" className="font-medium text-primary hover:underline">
            前往 AI 内容生成设置
          </Link>
        </div>
        <SiteLanguageSettingsForm settings={settings} />
      </div>
    </AdminShell>
  );
}
