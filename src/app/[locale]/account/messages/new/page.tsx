import { noIndexMetadata } from "@/lib/seo/noindex";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { auth } from "@/auth";
import { ContactTicketForm } from "@/components/account/contact-ticket-form";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";

export const metadata = noIndexMetadata;

export default async function NewAccountMessagePage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const currentLocale = locale as Locale;
  const [t, session] = await Promise.all([
    getTranslations({ locale, namespace: "accountMessages" }),
    auth()
  ]);
  const loginPath = `${localePathFor("/login", currentLocale)}?callbackUrl=${encodeURIComponent(localePathFor("/account/messages/new", currentLocale))}`;

  if (!session?.user) {
    return (
      <StorefrontShell locale={currentLocale}>
        <section className="py-10">
          <Card className="max-w-xl">
            <CardHeader>
              <CardTitle>{t("loginRequiredTitle")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">{t("loginRequiredDescription")}</p>
              <Button asChild>
                <Link href={loginPath}>{t("loginAction")}</Link>
              </Button>
            </CardContent>
          </Card>
        </section>
      </StorefrontShell>
    );
  }

  return (
    <StorefrontShell locale={currentLocale}>
      <section className="space-y-6 py-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-semibold">{t("newTicketTitle")}</h1>
            <p className="mt-2 text-muted-foreground">{t("newTicketDescription")}</p>
          </div>
          <Button asChild variant="outline">
            <Link href={localePathFor("/account/messages", currentLocale)}>{t("backToMessages")}</Link>
          </Button>
        </div>

        <Card className="max-w-2xl">
          <CardContent className="p-6">
            <ContactTicketForm
              locale={currentLocale}
              labels={{
                subject: t("subject"),
                category: t("category"),
                message: t("message"),
                submitTicket: t("submitTicket"),
                submitting: t("submitting"),
                ticketCreated: t("ticketCreated"),
                createFailed: t("createFailed"),
                closeToast: t("closeToast"),
                categories: {
                  general: t("categories.general"),
                  product: t("categories.product"),
                  order: t("categories.order"),
                  payment: t("categories.payment"),
                  shipping: t("categories.shipping"),
                  after_sales: t("categories.after_sales"),
                  business: t("categories.business"),
                  other: t("categories.other")
                }
              }}
            />
          </CardContent>
        </Card>
      </section>
    </StorefrontShell>
  );
}
