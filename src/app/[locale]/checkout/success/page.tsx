import { noIndexMetadata } from "@/lib/seo/noindex";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { formatOrderAmount } from "@/lib/order-format";
import { prisma } from "@/lib/prisma";

export const metadata = noIndexMetadata;

export const dynamic = "force-dynamic";
export const revalidate = 0;

function firstSearchParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function CheckoutSuccessPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  const query = (await searchParams) ?? {};
  const currentLocale = locale as Locale;
  const orderId = firstSearchParam(query.order);
  const paymentSyncPending = firstSearchParam(query.paymentSyncPending) === "1";
  const [t, session] = await Promise.all([
    getTranslations({ locale, namespace: "checkout" }),
    auth()
  ]);

  if (!orderId) {
    notFound();
  }

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      orderNumber: true,
      userId: true,
      status: true,
      paymentStatus: true,
      subtotalAmount: true,
      shippingAmount: true,
      taxAmount: true,
      discountAmount: true,
      couponCode: true,
      totalAmount: true,
      currency: true
    }
  });

  if (!order) {
    notFound();
  }

  if (order.userId && order.userId !== session?.user?.id) {
    notFound();
  }

  return (
    <StorefrontShell locale={currentLocale}>
      <section className="py-10">
        <div className="mx-auto max-w-2xl rounded-2xl border bg-card p-8 text-center shadow-sm">
          <div className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full text-2xl ${
            paymentSyncPending ? "bg-amber-100 text-amber-700" : "bg-green-100 text-green-700"
          }`}>
            {paymentSyncPending ? "!" : "✓"}
          </div>
          <h1 className="mt-5 text-3xl font-semibold">
            {paymentSyncPending
              ? t("paymentConfirmationPending")
              : order.paymentStatus === "paid"
                ? t("paymentSuccessful")
                : t("orderPlacedSuccessfully")}
          </h1>
          {paymentSyncPending ? (
            <p className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              {t("paymentCapturedSyncPending")}
            </p>
          ) : null}
          <dl className="mt-6 grid gap-3 rounded-xl bg-muted/40 p-5 text-left sm:grid-cols-2">
            <div>
              <dt className="text-sm text-muted-foreground">{t("orderNumber")}</dt>
              <dd className="mt-1 font-medium">{order.orderNumber}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">{t("total")}</dt>
              <dd className="mt-1 font-medium">
                {formatOrderAmount(order.totalAmount, order.currency, currentLocale)}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">{t("subtotal")}</dt>
              <dd className="mt-1 font-medium">
                {formatOrderAmount(order.subtotalAmount, order.currency, currentLocale)}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">{t("shipping")}</dt>
              <dd className="mt-1 font-medium">
                {formatOrderAmount(order.shippingAmount, order.currency, currentLocale)}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">{t("tax")}</dt>
              <dd className="mt-1 font-medium">
                {formatOrderAmount(order.taxAmount, order.currency, currentLocale)}
              </dd>
            </div>
            {Number(order.discountAmount) > 0 ? (
              <div>
                <dt className="text-sm text-muted-foreground">
                  {t("discount")}
                  {order.couponCode ? ` (${order.couponCode})` : ""}
                </dt>
                <dd className="mt-1 font-medium text-green-700">
                  -{formatOrderAmount(order.discountAmount, order.currency, currentLocale)}
                </dd>
              </div>
            ) : null}
            <div>
              <dt className="text-sm text-muted-foreground">{t("orderStatus")}</dt>
              <dd className="mt-1 font-medium">{t(`statuses.${order.status}`)}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">{t("paymentStatus")}</dt>
              <dd className="mt-1 font-medium">{t(`paymentStatuses.${order.paymentStatus}`)}</dd>
            </div>
          </dl>
          {order.paymentStatus === "paid" || paymentSyncPending ? null : (
            <p className="mt-4 text-sm text-muted-foreground">{t("awaitingPaymentNote")}</p>
          )}
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            {order.userId ? (
              <Button asChild>
                <Link href={localePathFor(`/account/orders/${order.id}`, currentLocale)}>
                  {t("viewOrder")}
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
