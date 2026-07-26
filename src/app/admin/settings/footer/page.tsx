import { AdminShell } from "@/components/admin-shell";
import { FooterSettingsForm } from "@/components/admin/site-settings-form";
import { getContactSettings } from "@/lib/settings/contact-settings";
import { buildFooterContactSummary } from "@/lib/settings/footer-contact-info";
import { getSiteSettings } from "@/lib/settings/site-settings";

export default async function AdminFooterSettingsPage() {
  const [settings, contactSettings] = await Promise.all([
    getSiteSettings(),
    getContactSettings()
  ]);
  const contactSummary = buildFooterContactSummary(contactSettings);

  return (
    <AdminShell title="Footer 页脚" description="管理前台页脚栏目、链接和多语言内容。">
      <FooterSettingsForm
        footerSettings={settings.footerSettings}
        contactSummary={contactSummary}
      />
    </AdminShell>
  );
}
