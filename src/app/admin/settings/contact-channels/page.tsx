import { AdminShell } from "@/components/admin-shell";
import { ContactChannelsSettingsForm } from "@/components/admin/contact-channels-settings-form";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { getContactSettings } from "@/lib/settings/contact-settings";

export default async function AdminContactChannelsPage() {
  await requireSuperAdmin("/admin/settings/contact-channels");
  const settings = await getContactSettings();
  return <AdminShell title="联系方式" description="统一管理全站公开使用的电话、邮箱、地址、WhatsApp 和微信信息。" callbackUrl="/admin/settings/contact-channels"><ContactChannelsSettingsForm settings={settings} /></AdminShell>;
}
