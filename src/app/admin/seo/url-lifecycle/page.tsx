import { AdminShell } from "@/components/admin-shell";
import { SeoSubnav } from "@/components/admin/seo-subnav";
import { UrlLifecycleManager } from "@/components/admin/url-lifecycle-manager";
import { getUrlLifecycleSettings } from "@/lib/seo/url-lifecycle-settings";

export default async function AdminSeoUrlLifecyclePage() {
  const settings = await getUrlLifecycleSettings();

  return (
    <AdminShell
      title="URL 管理"
      description="管理旧 URL、Slug 变更、永久重定向和 Gone 状态，减少 SEO 流量损失。"
      callbackUrl="/admin/seo/url-lifecycle"
    >
      <div className="space-y-6">
        <SeoSubnav active="url" />
        <UrlLifecycleManager rules={settings.rules} />
      </div>
    </AdminShell>
  );
}
