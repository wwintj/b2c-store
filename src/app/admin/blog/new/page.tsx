import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { BlogPostForm } from "@/components/admin/blog-post-form";

const errorMessages: Record<string, string> = {
  missing_required_fields: "請填寫標題、合法 slug 和正文內容。",
  slug_exists: "slug 已存在，請更換一個。"
};

export default async function NewBlogPostPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  noStore();

  const { error } = await searchParams;

  return (
    <AdminShell title="新增文章" description="建立新的部落格文章，可儲存為草稿或直接發布。">
      {error ? (
        <div className="mb-5 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {errorMessages[error] ?? "保存失敗，請檢查內容後再試。"}
        </div>
      ) : null}
      <BlogPostForm />
    </AdminShell>
  );
}
