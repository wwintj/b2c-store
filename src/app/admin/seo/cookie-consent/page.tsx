import { redirect } from "next/navigation";

export default function LegacyCookieConsentRoute() {
  redirect("/admin/content/legal/cookie-consent");
}
