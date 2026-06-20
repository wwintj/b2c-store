import { AdminShell } from "@/components/admin-shell";
import { BlogSettingsForm } from "@/components/admin/blog/blog-settings-form";
import { getBlogSettings } from "@/lib/blog-settings";

export default async function AdminBlogSettingsPage() {
  const settings = await getBlogSettings();
  return <AdminShell title="博客设置" description="管理博客首页 SEO、列表显示与默认内容。" callbackUrl="/admin/blog/settings"><BlogSettingsForm settings={settings} /></AdminShell>;
}
