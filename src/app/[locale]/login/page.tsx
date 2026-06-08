import { getTranslations } from "next-intl/server";
import { AuthPlaceholder } from "@/components/auth-placeholder";

export default async function LoginPage() {
  const t = await getTranslations("auth");
  return <AuthPlaceholder title={t("loginTitle")} description={t("loginDescription")} />;
}
