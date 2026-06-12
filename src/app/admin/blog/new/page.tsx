import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { BlogPostForm } from "@/components/admin/blog-post-form";

export default function NewBlogPostPage() {
  noStore();

  return (
    <AdminShell title="新增文章" description="建立新的部落格文章，可儲存為草稿或直接發布。">
      <BlogPostForm />
    </AdminShell>
  );
}
