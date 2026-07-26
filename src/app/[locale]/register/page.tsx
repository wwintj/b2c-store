import { noIndexMetadata } from "@/lib/seo/noindex";
import { getTranslations } from "next-intl/server";
import { StorefrontShell } from "@/components/storefront-shell";
import { RegisterForm } from "@/components/register-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { getGoogleOAuthCredentials } from "@/lib/auth/google-config";

export const metadata = noIndexMetadata;

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function RegisterPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth" });
  const currentLocale = locale as Locale;

  return (
    <StorefrontShell locale={currentLocale}>
      <section className="mx-auto max-w-md py-10">
        <Card>
          <CardHeader>
            <CardTitle>{t("registerTitle")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {t("registerDescription")}
            </p>
            <RegisterForm
              defaultRedirectUrl={localePathFor("/account", currentLocale)}
              loginHref={localePathFor("/login", currentLocale)}
              locale={currentLocale}
              googleLoginEnabled={Boolean(getGoogleOAuthCredentials())}
            />
          </CardContent>
        </Card>
      </section>
    </StorefrontShell>
  );
}
