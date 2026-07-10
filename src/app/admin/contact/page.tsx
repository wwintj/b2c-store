import { redirect } from "next/navigation";

export default function LegacyAdminContactPage() {
  redirect("/admin/contact/messages");
}
