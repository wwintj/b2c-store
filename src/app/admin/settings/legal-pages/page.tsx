import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { LegalPagesSettingsForm } from "@/components/admin/legal-pages-settings-form";
import { getLegalPagesSettings } from "@/lib/settings/legal-pages-settings";

export default async function AdminLegalPagesPage() {
  const settings = await getLegalPagesSettings();

  return (
    <AdminShell
      title="Legal Pages"
      description="管理 Privacy Policy 和 Cookie Policy 的启用状态、多语言标题与 Markdown 正文。"
      callbackUrl="/admin/settings/legal-pages"
    >
      <div className="mb-6 flex flex-wrap gap-3">
        <Link href="/admin/settings" className="rounded-md border px-4 py-2 text-sm hover:bg-muted">
          返回站点配置
        </Link>
        <Link href="/admin/seo/cookie-consent" className="rounded-md border px-4 py-2 text-sm hover:bg-muted">
          Cookie Consent
        </Link>
      </div>
      <LegalPagesSettingsForm settings={settings} />
    </AdminShell>
  );
}
