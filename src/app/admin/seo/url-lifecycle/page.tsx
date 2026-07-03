import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { UrlLifecycleManager } from "@/components/admin/url-lifecycle-manager";
import { getUrlLifecycleSettings } from "@/lib/seo/url-lifecycle-settings";

export default async function AdminSeoUrlLifecyclePage() {
  const settings = await getUrlLifecycleSettings();

  return (
    <AdminShell
      title="URL Lifecycle / Redirect Manager"
      description="管理舊 URL、slug 變更、刪除頁面和 Gone 狀態，降低 SEO 流量損失。"
      callbackUrl="/admin/seo/url-lifecycle"
    >
      <div className="mb-6 flex flex-wrap gap-3">
        <Link href="/admin/seo" className="rounded-md border px-4 py-2 text-sm hover:bg-muted">
          返回 SEO 設置
        </Link>
        <Link href="/admin/seo/check" className="rounded-md border px-4 py-2 text-sm hover:bg-muted">
          SEO 檢查
        </Link>
      </div>
      <UrlLifecycleManager rules={settings.rules} />
    </AdminShell>
  );
}
