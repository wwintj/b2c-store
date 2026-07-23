import { redirect } from "next/navigation";

export default function AdminHomeSettingsPage() {
  redirect("/admin/seo/settings#homepage-seo");
}
