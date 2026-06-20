import { AdminShell } from "@/components/admin-shell";
import { BlogSettingsForm } from "@/components/admin/blog/blog-settings-form";
import { getBlogSettings } from "@/lib/blog-settings";
import { getBlogEditorFallbackOrder } from "@/lib/blog-settings-types";
import { prisma } from "@/lib/prisma";

export default async function AdminBlogSettingsPage() {
  const settings = await getBlogSettings();
  const posts = await prisma.blogPost.findMany({
    where: { status: { in: ["published", "draft"] } },
    select: { id: true, title: true, status: true, translations: { select: { locale: true, title: true } } },
    orderBy: [{ publishedAt: "desc" }, { updatedAt: "desc" }],
    take: 100
  });
  const fallbackOrder = getBlogEditorFallbackOrder(settings.editing.defaultEditorLocale);
  const featuredPostOptions = posts.map((post) => ({
    id: post.id,
    title: fallbackOrder.map((locale) => post.translations.find((translation) => translation.locale === locale)?.title).find(Boolean) || post.title,
    status: post.status
  }));
  return <AdminShell title="博客设置" description="管理博客首页 SEO、列表显示与默认内容。" callbackUrl="/admin/blog/settings"><BlogSettingsForm settings={settings} featuredPostOptions={featuredPostOptions} /></AdminShell>;
}
