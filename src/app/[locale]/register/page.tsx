import { getTranslations } from "next-intl/server";
import { AuthPlaceholder } from "@/components/auth-placeholder";
import type { Locale } from "@/i18n/routing";

export default async function RegisterPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth" });
  return (
    <AuthPlaceholder
      title={t("registerTitle")}
      description={t("registerDescription")}
      locale={locale as Locale}
    />
  );
}
