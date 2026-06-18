import { getLocale, getTranslations } from "next-intl/server";
import { NotFoundRedirect } from "@/components/not-found-redirect";
import { isLocale, routing, type Locale } from "@/i18n/routing";

function localeHome(locale: string) {
  return isLocale(locale) ? `/${locale}` : `/${routing.defaultLocale}`;
}

export default async function LocaleNotFound() {
  const locale = await getLocale();
  const t = await getTranslations({ locale: locale as Locale, namespace: "notFoundPage" });

  return (
    <NotFoundRedirect
      title={t("title")}
      description={t("description")}
      redirecting={t("redirecting")}
      backLabel={t("goBack")}
      homeLabel={t("goHome")}
      homeHref={localeHome(locale)}
    />
  );
}
