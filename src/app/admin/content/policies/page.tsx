import { redirect } from "next/navigation";

export default function LegacyPolicyPagesRoute() {
  redirect("/admin/content/legal");
}
