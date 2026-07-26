import { noIndexMetadata } from "@/lib/seo/noindex";
import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import zhMessages from "../../../messages/zh.json";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LoginForm } from "@/components/login-form";
import { getGoogleOAuthCredentials } from "@/lib/auth/google-config";
import {
  getSafeInternalCallbackUrl,
  isAdminCallbackUrl
} from "@/lib/auth/safe-callback-url";
import { getSiteSettings } from "@/lib/settings/site-settings";

export const metadata = noIndexMetadata;

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function LoginPage({
  searchParams
}: {
  searchParams: Promise<{ callbackUrl?: string; message?: string }>;
}) {
  noStore();

  const [{ callbackUrl, message }, siteSettings] = await Promise.all([
    searchParams,
    getSiteSettings()
  ]);
  const t = zhMessages.auth;
  const passwordChanged = message === "password_changed";
  const sessionExpired = message === "session_expired";
  const safeCallbackUrl = getSafeInternalCallbackUrl(callbackUrl, {
    allowAdmin: true,
    fallbackUrl: "/account"
  });
  const isAdminCallback = isAdminCallbackUrl(safeCallbackUrl);
  const googleLoginEnabled =
    Boolean(getGoogleOAuthCredentials()) && !isAdminCallback;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/" className="text-lg font-semibold">
            {siteSettings.frontendSiteName}
          </Link>
          <Link href="/" className="text-sm text-muted-foreground">
            {zhMessages.common.home}
          </Link>
        </div>
      </header>
      <main className="container">
        <section className="mx-auto max-w-md py-10">
          <Card>
            <CardHeader>
              <CardTitle>{t.loginTitle}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                {t.loginDescription}
              </p>
              {isAdminCallback ? (
                <p className="rounded-md border bg-muted p-3 text-sm text-muted-foreground">
                  {t.adminCallbackNotice}
                </p>
              ) : null}
              {passwordChanged ? (
                <p className="rounded-md border bg-muted p-3 text-sm text-muted-foreground">
                  {t.passwordChanged}
                </p>
              ) : null}
              {sessionExpired ? (
                <p className="rounded-md border bg-muted p-3 text-sm text-muted-foreground">
                  当前会话已失效，请重新登录。
                </p>
              ) : null}
              <LoginForm
                emailLabel={t.emailLabel}
                passwordLabel={t.passwordLabel}
                submitLabel={t.loginSubmit}
                invalidCredentialsLabel={t.invalidCredentials}
                forbiddenLabel={t.forbidden}
                locale="zh"
                googleLoginEnabled={googleLoginEnabled}
                googleLabels={{
                  continueWithGoogle: t.continueWithGoogle,
                  orContinueWithEmail: t.orContinueWithEmail,
                  googleSignInPending: t.googleSignInPending,
                  googleSignInFailed: t.googleSignInFailed
                }}
                googleErrorLabels={{
                  googleSignInFailed: t.googleSignInFailed,
                  googleAccountNotLinked: t.googleAccountNotLinked,
                  googleSignInUnavailable: t.googleSignInUnavailable
                }}
              />
              <p className="text-center text-sm text-muted-foreground">
                {t.noAccount}{" "}
                <Link
                  href="/register"
                  className="font-medium text-foreground underline-offset-4 hover:underline"
                >
                  {t.createOne}
                </Link>
              </p>
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  );
}
