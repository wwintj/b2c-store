import { AdminShell } from "@/components/admin-shell";
import { ContactSettingsForm } from "@/components/admin/contact-settings-form";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { getContactSettings } from "@/lib/settings/contact-settings";

export default async function AdminContactUsContentPage() {
  await requireSuperAdmin("/admin/content/contact-us");
  const settings = await getContactSettings();

  return (
    <AdminShell
      title="联系我们"
      description="管理联系我们页面的文案、表单展示、地图和 SEO。"
      callbackUrl="/admin/content/contact-us"
    >
      <ContactSettingsForm settings={settings} />
    </AdminShell>
  );
}
