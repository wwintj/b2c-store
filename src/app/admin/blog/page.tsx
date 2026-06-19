import { redirect } from "next/navigation";

export default function LegacyAdminBlogPage() {
  redirect("/admin/blog/posts");
}
