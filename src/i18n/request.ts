import { getRequestConfig } from "next-intl/server";
import { notFound } from "next/navigation";
import { isLocale, routing } from "@/i18n/routing";

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;

  if (!requested) {
    return {
      locale: routing.defaultLocale,
      messages: (await import(`../../messages/${routing.defaultLocale}.json`)).default
    };
  }

  if (!isLocale(requested)) {
    notFound();
  }

  const locale = requested;

  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default
  };
});
