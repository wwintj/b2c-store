import { redirect } from "next/navigation";

export default function LegacyAdminContactPage() {
  redirect("/admin/customers/tickets");
}
