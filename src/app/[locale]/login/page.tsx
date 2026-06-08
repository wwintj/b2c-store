import { getTranslations } from "next-intl/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LoginForm } from "@/components/login-form";
import { StorefrontShell } from "@/components/storefront-shell";

export default async function LoginPage() {
  const t = await getTranslations("auth");

  return (
    <StorefrontShell>
      <section className="mx-auto max-w-md py-10">
        <Card>
          <CardHeader>
            <CardTitle>{t("loginTitle")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {t("loginDescription")}
            </p>
            <LoginForm
              emailLabel={t("emailLabel")}
              passwordLabel={t("passwordLabel")}
              submitLabel={t("loginSubmit")}
              invalidCredentialsLabel={t("invalidCredentials")}
              forbiddenLabel={t("forbidden")}
            />
          </CardContent>
        </Card>
      </section>
    </StorefrontShell>
  );
}
