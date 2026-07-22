import { redirect } from "next/navigation";

export default function LegacyAiLocalizationPage() {
  redirect("/admin/settings/ai-content");
}
