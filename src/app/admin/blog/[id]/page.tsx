import { notFound } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { BlogPostForm } from "@/components/admin/blog-post-form";
import { prisma } from "@/lib/prisma";

export default async function EditBlogPostPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  noStore();

  const { id } = await params;
  const post = await prisma.blogPost.findUnique({
    where: { id }
  });

  if (!post) {
    notFound();
  }

  return (
    <AdminShell title="編輯文章" description="更新文章內容、發布狀態與 SEO 設定。">
      <BlogPostForm post={post} />
    </AdminShell>
  );
}
