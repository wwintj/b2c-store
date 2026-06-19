import { AdminShell } from "@/components/admin-shell";
import { ContactSettingsForm } from "@/components/admin/contact-settings-form";
import { getContactSettings } from "@/lib/settings/contact-settings";

export default async function AdminContactUsContentPage() {
  const settings = await getContactSettings();

  return (
    <AdminShell
      title="Contact Us 頁面"
      description="管理前台 Contact Us 頁面的聯絡方式、表單設定與提交成功提示。"
      callbackUrl="/admin/content/contact-us"
    >
      <ContactSettingsForm settings={settings} />
    </AdminShell>
  );
}
