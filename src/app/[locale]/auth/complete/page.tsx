import { unstable_noStore as noStore } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { auth } from "@/auth";
import { OAuthLoginComplete } from "@/components/oauth-login-complete";
import { StorefrontShell } from "@/components/storefront-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { getSafeInternalCallbackUrl } from "@/lib/auth/safe-callback-url";
import { noIndexMetadata } from "@/lib/seo/noindex";

export const metadata = noIndexMetadata;
export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function LocalizedOAuthCompletePage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  noStore();

  const [{ locale }, { callbackUrl }, session] = await Promise.all([
    params,
    searchParams,
    auth()
  ]);
  const currentLocale = locale as Locale;
  const t = await getTranslations({ locale, namespace: "auth" });

  if (!session?.user?.id) {
    redirect(
      `${localePathFor("/login", currentLocale)}?error=googleSignInFailed`
    );
  }

  const safeCallbackUrl = getSafeInternalCallbackUrl(callbackUrl, {
    allowAdmin: false,
    fallbackUrl: localePathFor("/account", currentLocale)
  });

  return (
    <StorefrontShell locale={currentLocale}>
      <section className="mx-auto max-w-md py-10">
        <Card>
          <CardHeader>
            <CardTitle>{t("completingSignIn")}</CardTitle>
          </CardHeader>
          <CardContent>
            <OAuthLoginComplete
              callbackUrl={safeCallbackUrl}
              completingLabel={t("completingSignIn")}
              cartMergeWarningLabel={t("googleCartMergeWarning")}
            />
          </CardContent>
        </Card>
      </section>
    </StorefrontShell>
  );
}
