import { noIndexMetadata } from "@/lib/seo/noindex";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { auth } from "@/auth";
import { StorefrontFeatureDisabledState } from "@/components/storefront-feature-disabled-state";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";
import { getCartSettings } from "@/lib/settings/cart-settings";

function formatDate(date: Date | null | undefined, locale: string) {
  if (!date) return "";

  return date.toLocaleDateString(locale === "zh" ? "zh-CN" : locale, {
    year: "numeric",
    month: "long",
    day: "numeric"
  });
}

export const metadata = noIndexMetadata;

export default async function AccountPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const [t, cartSettings, session] = await Promise.all([
    getTranslations({ locale }),
    getCartSettings(),
    auth()
  ]);
  const user = session?.user?.id
    ? await prisma.user.findUnique({
        where: { id: session.user.id },
        select: {
          email: true,
          name: true,
          role: true,
          createdAt: true
        }
      })
    : null;
  const isAdmin = session?.user?.role === "super_admin" && session.user.status === "active";
  const accountPath = localePathFor("/account", locale as Locale);
  const loginPath = `${localePathFor("/login", locale as Locale)}?callbackUrl=${encodeURIComponent(accountPath)}`;

  return (
    <StorefrontShell locale={locale as Locale}>
      {!session?.user ? (
        <section className="py-10">
          <Card className="max-w-xl">
            <CardHeader>
              <CardTitle>{t("account.loginRequiredTitle")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">{t("account.loginRequiredDescription")}</p>
              <Button asChild>
                <Link href={loginPath}>{t("account.loginAction")}</Link>
              </Button>
            </CardContent>
          </Card>
        </section>
      ) : isAdmin ? (
        <section className="space-y-6 py-10">
          <div>
            <h1 className="text-3xl font-semibold">{t("account.title")}</h1>
            <p className="mt-2 text-muted-foreground">{t("account.adminNotice")}</p>
          </div>
          <Card className="max-w-2xl">
            <CardHeader>
              <CardTitle>{t("account.enterAdmin")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">{t("account.adminDescription")}</p>
              <Button asChild>
                <Link href="/admin">{t("account.enterAdmin")}</Link>
              </Button>
            </CardContent>
          </Card>
        </section>
      ) : cartSettings.enabled ? (
        <section className="space-y-6 py-10">
          <div>
            <h1 className="text-3xl font-semibold">{t("account.title")}</h1>
            <p className="mt-2 text-muted-foreground">{t("account.description")}</p>
          </div>

          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(280px,0.8fr)]">
            <Card>
              <CardHeader>
                <CardTitle>{t("account.infoTitle")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p>
                  <span className="font-medium">{t("account.email")}: </span>
                  <span className="text-muted-foreground">{user?.email ?? session.user.email}</span>
                </p>
                <p>
                  <span className="font-medium">{t("account.name")}: </span>
                  <span className="text-muted-foreground">{user?.name || session.user.name || t("account.notProvided")}</span>
                </p>
                <p>
                  <span className="font-medium">{t("account.role")}: </span>
                  <span className="text-muted-foreground">{t("account.customerRole")}</span>
                </p>
                {user?.createdAt ? (
                  <p>
                    <span className="font-medium">{t("account.registeredAt")}: </span>
                    <span className="text-muted-foreground">{formatDate(user.createdAt, locale)}</span>
                  </p>
                ) : null}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t("account.actionsTitle")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button asChild className="w-full" variant="outline">
                  <Link href={localePathFor("/cart", locale as Locale)}>{t("account.viewCart")}</Link>
                </Button>
                <Button asChild className="w-full" variant="outline">
                  <Link href={localePathFor("/account/orders", locale as Locale)}>{t("account.viewOrders")}</Link>
                </Button>
                <Button asChild className="w-full" variant="outline">
                  <Link href={localePathFor("/account/addresses", locale as Locale)}>{t("account.viewAddresses")}</Link>
                </Button>
                <Button asChild className="w-full" variant="outline">
                  <Link href={localePathFor("/account/messages", locale as Locale)}>{t("account.viewMessages")}</Link>
                </Button>
                <Button className="w-full" variant="outline" disabled>
                  {t("account.editProfileSoon")}
                </Button>
              </CardContent>
            </Card>
          </div>
        </section>
      ) : (
        <StorefrontFeatureDisabledState
          title={t("account.featureDisabledTitle")}
          description={t("account.featureDisabledDescription")}
        />
      )}
    </StorefrontShell>
  );
}
