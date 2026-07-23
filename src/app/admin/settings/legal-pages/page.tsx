import { redirect } from "next/navigation";

export default function LegacyLegalPagesRoute() {
  redirect("/admin/content/legal");
}
