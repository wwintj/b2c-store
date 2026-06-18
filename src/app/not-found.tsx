import { getTranslations } from "next-intl/server";
import { NotFoundRedirect } from "@/components/not-found-redirect";

export default async function NotFound() {
  const t = await getTranslations({ locale: "en", namespace: "notFoundPage" });

  return (
    <NotFoundRedirect
      title={t("title")}
      description={t("description")}
      redirecting={t("redirecting")}
      backLabel={t("goBack")}
      homeLabel={t("goHome")}
      homeHref="/"
    />
  );
}
