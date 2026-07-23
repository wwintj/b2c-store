import { AdminShell } from "@/components/admin-shell";
import { FloatingContactSettingsForm } from "@/components/admin/floating-contact-settings-form";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { getContactSettings } from "@/lib/settings/contact-settings";

export default async function AdminFloatingContactPage() {
  await requireSuperAdmin("/admin/settings/floating-contact");
  const settings = await getContactSettings();
  return <AdminShell title="浮动联系按钮" description="控制全站浮动联系按钮的显示方式，不重复维护联系方式。" callbackUrl="/admin/settings/floating-contact"><FloatingContactSettingsForm settings={settings} /></AdminShell>;
}
