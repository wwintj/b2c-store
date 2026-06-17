import { noIndexMetadata } from "@/lib/seo/noindex";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { auth } from "@/auth";
import { StorefrontFeatureDisabledState } from "@/components/storefront-feature-disabled-state";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { formatOrderAmount, formatOrderDate } from "@/lib/order-format";
import { prisma } from "@/lib/prisma";
import { getCartSettings } from "@/lib/settings/cart-settings";

export const metadata = noIndexMetadata;

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function OrdersPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const currentLocale = locale as Locale;
  const [t, cartSettings, session] = await Promise.all([
    getTranslations({ locale, namespace: "orders" }),
    getCartSettings(),
    auth()
  ]);
  const ordersPath = localePathFor("/account/orders", currentLocale);
  const loginPath = `${localePathFor("/login", currentLocale)}?callbackUrl=${encodeURIComponent(ordersPath)}`;

  const orders = session?.user?.id
    ? await prisma.order.findMany({
        where: {
          userId: session.user.id,
          deletedAt: null
        },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          orderNumber: true,
          status: true,
          paymentStatus: true,
          totalAmount: true,
          currency: true,
          createdAt: true
        }
      })
    : [];

  return (
    <StorefrontShell locale={currentLocale}>
      {!cartSettings.enabled ? (
        <StorefrontFeatureDisabledState
          title={t("disabledTitle")}
          description={t("disabledDescription")}
        />
      ) : !session?.user ? (
        <section className="py-10">
          <div className="max-w-xl rounded-md border bg-muted/30 p-8">
            <h1 className="text-3xl font-semibold">{t("loginRequiredTitle")}</h1>
            <p className="mt-3 text-muted-foreground">{t("loginRequiredDescription")}</p>
            <Button asChild className="mt-5">
              <Link href={loginPath}>{t("loginAction")}</Link>
            </Button>
          </div>
        </section>
      ) : (
        <section className="space-y-6 py-10">
          <div>
            <h1 className="text-3xl font-semibold">{t("title")}</h1>
            <p className="mt-2 text-muted-foreground">{t("description")}</p>
          </div>

          {orders.length ? (
            <div className="overflow-x-auto rounded-md border">
              <table className="min-w-[760px] w-full text-left text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="px-3 py-2 font-medium">{t("orderNumber")}</th>
                    <th className="px-3 py-2 font-medium">{t("placedAt")}</th>
                    <th className="px-3 py-2 font-medium">{t("orderStatus")}</th>
                    <th className="px-3 py-2 font-medium">{t("paymentStatus")}</th>
                    <th className="px-3 py-2 font-medium">{t("total")}</th>
                    <th className="px-3 py-2 font-medium">{t("actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.id} className="border-t">
                      <td className="px-3 py-4 font-medium">{order.orderNumber}</td>
                      <td className="px-3 py-4">{formatOrderDate(order.createdAt, currentLocale)}</td>
                      <td className="px-3 py-4">{t(`statuses.${order.status}`)}</td>
                      <td className="px-3 py-4">{t(`paymentStatuses.${order.paymentStatus}`)}</td>
                      <td className="px-3 py-4">
                        {formatOrderAmount(order.totalAmount, order.currency, currentLocale)}
                      </td>
                      <td className="px-3 py-4">
                        <Button asChild size="sm" variant="outline">
                          <Link href={localePathFor(`/account/orders/${order.id}`, currentLocale)}>
                            {t("viewDetails")}
                          </Link>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="max-w-xl rounded-md border bg-muted/30 p-8">
              <h2 className="text-2xl font-semibold">{t("noOrdersTitle")}</h2>
              <p className="mt-3 text-muted-foreground">{t("noOrdersDescription")}</p>
              <Button asChild className="mt-5">
                <Link href={localePathFor("/products", currentLocale)}>{t("continueShopping")}</Link>
              </Button>
            </div>
          )}
        </section>
      )}
    </StorefrontShell>
  );
}
