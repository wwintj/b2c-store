import { redirect } from "next/navigation";

export default async function LegacyEditBlogPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/admin/blog/posts/${id}/edit`);
}
