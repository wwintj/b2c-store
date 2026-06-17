import { noIndexMetadata } from "@/lib/seo/noindex";
import { unstable_noStore as noStore } from "next/cache";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { StorefrontShell } from "@/components/storefront-shell";
import { LoginForm } from "@/components/login-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";

export const metadata = noIndexMetadata;

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function LocalizedLoginPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ callbackUrl?: string; message?: string }>;
}) {
  noStore();

  const [{ locale }, { callbackUrl, message }] = await Promise.all([params, searchParams]);
  const t = await getTranslations({ locale, namespace: "auth" });
  const passwordChanged = message === "password_changed";
  const isAdminCallback = callbackUrl?.startsWith("/admin") ?? false;

  return (
    <StorefrontShell locale={locale as Locale}>
      <section className="mx-auto max-w-md py-10">
        <Card>
          <CardHeader>
            <CardTitle>{t("loginTitle")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">{t("loginDescription")}</p>
            {isAdminCallback ? (
              <p className="rounded-md border bg-muted p-3 text-sm text-muted-foreground">
                {t("adminCallbackNotice")}
              </p>
            ) : null}
            {passwordChanged ? (
              <p className="rounded-md border bg-muted p-3 text-sm text-muted-foreground">
                {t("passwordChanged")}
              </p>
            ) : null}
            <LoginForm
              emailLabel={t("emailLabel")}
              passwordLabel={t("passwordLabel")}
              submitLabel={t("loginSubmit")}
              invalidCredentialsLabel={t("invalidCredentials")}
              forbiddenLabel={t("forbidden")}
              defaultRedirectUrl={localePathFor("/account", locale as Locale)}
            />
            <p className="text-center text-sm text-muted-foreground">
              {t("noAccount")}{" "}
              <Link
                href={localePathFor("/register", locale as Locale)}
                className="font-medium text-foreground underline-offset-4 hover:underline"
              >
                {t("createOne")}
              </Link>
            </p>
          </CardContent>
        </Card>
      </section>
    </StorefrontShell>
  );
}
