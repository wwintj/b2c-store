import { notFound } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { BlogPostForm } from "@/components/admin/blog-post-form";
import { prisma } from "@/lib/prisma";

const errorMessages: Record<string, string> = {
  missing_required_fields: "請填寫標題、合法 slug 和正文內容。",
  slug_exists: "slug 已存在，請更換一個。"
};

const savedMessages: Record<string, string> = {
  draft: "草稿已保存。",
  published: "文章已發布。",
  default: "文章已保存。"
};

export default async function EditBlogPostPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  noStore();

  const { id } = await params;
  const { error, saved } = await searchParams;
  const post = await prisma.blogPost.findUnique({
    where: { id }
  });

  if (!post) {
    notFound();
  }

  return (
    <AdminShell title="編輯文章" description="更新文章內容、發布狀態與 SEO 設定。">
      {saved ? (
        <div className="mb-5 rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          {savedMessages[saved] ?? savedMessages.default}
        </div>
      ) : null}
      {error ? (
        <div className="mb-5 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {errorMessages[error] ?? "保存失敗，請檢查內容後再試。"}
        </div>
      ) : null}
      <BlogPostForm post={post} />
    </AdminShell>
  );
}
