import { noIndexMetadata } from "@/lib/seo/noindex";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export const metadata = noIndexMetadata;

export default async function CheckoutCancelPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  const currentLocale = locale as Locale;
  const t = await getTranslations({ locale, namespace: "checkout" });
  const orderId = first(query.order) || "";

  return (
    <StorefrontShell locale={currentLocale}>
      <section className="py-10">
        <div className="mx-auto max-w-2xl rounded-2xl border bg-card p-8 text-center shadow-sm">
          <h1 className="text-3xl font-semibold">{t("paymentCancelled")}</h1>
          <p className="mt-3 text-muted-foreground">{t("createdButUnpaid")}</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            {orderId ? (
              <Button asChild>
                <Link href={`${localePathFor("/checkout/payment", currentLocale)}?order=${orderId}`}>
                  {t("returnToPayment")}
                </Link>
              </Button>
            ) : null}
            <Button asChild variant="outline">
              <Link href={localePathFor("/products", currentLocale)}>{t("continueShopping")}</Link>
            </Button>
          </div>
        </div>
      </section>
    </StorefrontShell>
  );
}
