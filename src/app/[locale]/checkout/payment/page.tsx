import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { formatOrderAmount } from "@/lib/order-format";
import { startPaypalCheckout, startStripeCheckout } from "@/lib/payment-actions";
import { prisma } from "@/lib/prisma";
import { getPaymentSettings } from "@/lib/settings/payment-settings";

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function CheckoutPaymentPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  const currentLocale = locale as Locale;
  const orderId = first(query.order);
  const [t, settings] = await Promise.all([
    getTranslations({ locale, namespace: "checkout" }),
    getPaymentSettings()
  ]);

  if (!orderId) notFound();

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      orderNumber: true,
      paymentStatus: true,
      currency: true,
      totalAmount: true,
      deletedAt: true
    }
  });

  if (!order || order.deletedAt) notFound();

  return (
    <StorefrontShell locale={currentLocale}>
      <section className="py-10">
        <div className="mx-auto max-w-2xl rounded-2xl border bg-card p-8 shadow-sm">
          <h1 className="text-3xl font-semibold">{t("paymentMethod")}</h1>
          <p className="mt-2 text-muted-foreground">
            {t("orderNumber")}: {order.orderNumber}
          </p>
          <p className="mt-1 text-lg font-semibold">
            {formatOrderAmount(order.totalAmount, order.currency, currentLocale)}
          </p>

          {first(query.error) ? (
            <p className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {t("paymentStartFailed")}
            </p>
          ) : null}

          {order.paymentStatus === "paid" ? (
            <Button asChild className="mt-6">
              <Link href={`${localePathFor("/checkout/success", currentLocale)}?order=${order.id}`}>
                {t("viewOrder")}
              </Link>
            </Button>
          ) : settings.stripe.enabled || settings.paypal.enabled ? (
            <div className="mt-6 grid gap-3">
              {settings.stripe.enabled ? (
                <form action={startStripeCheckout}>
                  <input type="hidden" name="orderId" value={order.id} />
                  <input type="hidden" name="locale" value={currentLocale} />
                  <Button type="submit" className="w-full">{t("payWithStripe")}</Button>
                </form>
              ) : null}
              {settings.paypal.enabled ? (
                <form action={startPaypalCheckout}>
                  <input type="hidden" name="orderId" value={order.id} />
                  <input type="hidden" name="locale" value={currentLocale} />
                  <Button type="submit" className="w-full" variant="outline">{t("payWithPayPal")}</Button>
                </form>
              ) : null}
            </div>
          ) : (
            <p className="mt-6 rounded-md border bg-muted/40 p-4 text-sm text-muted-foreground">
              {t("onlinePaymentUnavailable")}
            </p>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild variant="outline">
              <Link href={localePathFor("/products", currentLocale)}>{t("continueShopping")}</Link>
            </Button>
          </div>
        </div>
      </section>
    </StorefrontShell>
  );
}
