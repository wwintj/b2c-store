import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { auth } from "@/auth";
import { StorefrontFeatureDisabledState } from "@/components/storefront-feature-disabled-state";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { getCartSettings } from "@/lib/settings/cart-settings";

export default async function OrdersPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const [t, cartSettings, session] = await Promise.all([
    getTranslations({ locale, namespace: "orders" }),
    getCartSettings(),
    auth()
  ]);
  const ordersPath = localePathFor("/account/orders", locale as Locale);
  const loginPath = `${localePathFor("/login", locale as Locale)}?callbackUrl=${encodeURIComponent(ordersPath)}`;

  return (
    <StorefrontShell locale={locale as Locale}>
      {!cartSettings.enabled ? (
        <StorefrontFeatureDisabledState
          title={t("disabledTitle")}
          description={t("disabledDescription")}
        />
      ) : !session?.user ? (
        <section className="py-10">
          <div className="max-w-xl rounded-md border bg-muted/30 p-8">
            <h1 className="text-3xl font-semibold">{t("loginRequiredTitle")}</h1>
            <p className="mt-3 text-muted-foreground">{t("loginRequiredDescription")}</p>
            <Button asChild className="mt-5">
              <Link href={loginPath}>{t("loginAction")}</Link>
            </Button>
          </div>
        </section>
      ) : (
        <section className="py-10">
          <div className="max-w-2xl rounded-md border bg-muted/30 p-8">
            <h1 className="text-3xl font-semibold">{t("comingSoonTitle")}</h1>
            <p className="mt-3 text-muted-foreground">{t("comingSoonDescription")}</p>
          </div>
        </section>
      )}
    </StorefrontShell>
  );
}
