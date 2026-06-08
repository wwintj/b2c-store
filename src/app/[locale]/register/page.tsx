import { getTranslations } from "next-intl/server";
import { AuthPlaceholder } from "@/components/auth-placeholder";

export default async function RegisterPage() {
  const t = await getTranslations("auth");
  return <AuthPlaceholder title={t("registerTitle")} description={t("registerDescription")} />;
}
