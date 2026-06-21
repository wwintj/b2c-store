import { getTranslations } from "next-intl/server";
import { StorefrontShell } from "@/components/storefront-shell";
import { UnsubscribeForm } from "@/components/unsubscribe-form";
import type { Locale } from "@/i18n/routing";

export async function UnsubscribeContent({ locale, token }: { locale: Locale; token: string }) {
  const t = await getTranslations({ locale, namespace: "emailSubscription" });
  return <StorefrontShell locale={locale}><section className="py-16"><UnsubscribeForm token={token} labels={{ title: t("unsubscribeTitle"), description: t("unsubscribeDescription"), button: t("unsubscribeButton"), success: t("unsubscribeSuccess"), error: t("unsubscribeError") }} /></section></StorefrontShell>;
}
