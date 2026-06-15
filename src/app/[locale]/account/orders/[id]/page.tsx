import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { formatOrderAmount, formatOrderDate } from "@/lib/order-format";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function OrderDetailPage({
  params
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  const currentLocale = locale as Locale;
  const [t, session] = await Promise.all([
    getTranslations({ locale, namespace: "orders" }),
    auth()
  ]);

  if (!session?.user?.id) {
    notFound();
  }

  const order = await prisma.order.findFirst({
    where: {
      id,
      userId: session.user.id,
      deletedAt: null
    },
    include: {
      items: {
        orderBy: { createdAt: "asc" }
      }
    }
  });

  if (!order) {
    notFound();
  }
  const physicalItems = order.items.filter((item) => item.productType === "physical");
  const digitalItems = order.items.filter((item) => item.productType === "digital");
  const serviceItems = order.items.filter((item) => item.productType === "service");

  return (
    <StorefrontShell locale={currentLocale}>
      <section className="space-y-6 py-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href={localePathFor("/account/orders", currentLocale)}
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              ← {t("backToOrders")}
            </Link>
            <h1 className="mt-2 text-3xl font-semibold">{t("orderDetails")}</h1>
          </div>
          <div className="text-right">
            <p className="text-sm text-muted-foreground">{t("orderNumber")}</p>
            <p className="font-semibold">{order.orderNumber}</p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border bg-card p-5">
            <p className="text-sm text-muted-foreground">{t("placedAt")}</p>
            <p className="mt-1 font-medium">{formatOrderDate(order.createdAt, currentLocale)}</p>
          </div>
          <div className="rounded-xl border bg-card p-5">
            <p className="text-sm text-muted-foreground">{t("orderStatus")}</p>
            <p className="mt-1 font-medium">{t(`statuses.${order.status}`)}</p>
          </div>
          <div className="rounded-xl border bg-card p-5">
            <p className="text-sm text-muted-foreground">{t("paymentStatus")}</p>
            <p className="mt-1 font-medium">{t(`paymentStatuses.${order.paymentStatus}`)}</p>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-6">
            <div className="rounded-xl border bg-card p-5">
              <h2 className="text-xl font-semibold">{t("items")}</h2>
              <div className="mt-5 space-y-4">
                {order.items.map((item) => (
                  <div key={item.id} className="grid grid-cols-[64px_minmax(0,1fr)] gap-3 border-b pb-4 last:border-b-0 last:pb-0">
                    {item.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.imageUrl}
                        alt={item.productName}
                        className="h-16 w-16 rounded-md border object-contain"
                      />
                    ) : (
                      <span className="h-16 w-16 rounded-md bg-muted" />
                    )}
                    <div className="min-w-0">
                      <p className="font-medium">{item.productName}</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {t("quantity")}: {item.quantity}
                      </p>
                      <div className="mt-2 flex justify-between gap-3 text-sm">
                        <span>{formatOrderAmount(item.unitPrice, order.currency, currentLocale)}</span>
                        <span className="font-medium">
                          {formatOrderAmount(item.totalPrice, order.currency, currentLocale)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <aside className="space-y-6">
            <div className="rounded-xl border bg-card p-5">
              <h2 className="text-xl font-semibold">{t("customerInformation")}</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div>
                  <dt className="text-muted-foreground">{t("name")}</dt>
                  <dd className="font-medium">{order.name}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">{t("email")}</dt>
                  <dd className="font-medium">{order.email}</dd>
                </div>
                {order.phone ? (
                  <div>
                    <dt className="text-muted-foreground">{t("phone")}</dt>
                    <dd className="font-medium">{order.phone}</dd>
                  </div>
                ) : null}
              </dl>
            </div>

            <div className="rounded-xl border bg-card p-5">
              <h2 className="text-xl font-semibold">{t("shippingInformation")}</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div>
                  <dt className="text-muted-foreground">{t("address")}</dt>
                  <dd className="font-medium">
                    {[order.shippingAddress, order.shippingCity, order.shippingState, order.shippingCountry, order.shippingZip]
                      .filter(Boolean)
                      .join(", ")}
                  </dd>
                </div>
                {order.customerNote ? (
                  <div>
                    <dt className="text-muted-foreground">{t("orderNote")}</dt>
                    <dd className="font-medium">{order.customerNote}</dd>
                  </div>
                ) : null}
              </dl>
            </div>

            {physicalItems.length && (order.trackingCarrier || order.trackingNumber || order.trackingUrl || order.shippedAt) ? (
              <div className="rounded-xl border bg-card p-5">
                <h2 className="text-xl font-semibold">{t("trackingInformation")}</h2>
                <dl className="mt-4 space-y-3 text-sm">
                  {order.trackingCarrier ? (
                    <div>
                      <dt className="text-muted-foreground">{t("trackingCarrier")}</dt>
                      <dd className="font-medium">{order.trackingCarrier}</dd>
                    </div>
                  ) : null}
                  {order.trackingNumber ? (
                    <div>
                      <dt className="text-muted-foreground">{t("trackingNumber")}</dt>
                      <dd className="font-medium">{order.trackingNumber}</dd>
                    </div>
                  ) : null}
                  {order.trackingUrl ? (
                    <div>
                      <dt className="text-muted-foreground">{t("trackingLink")}</dt>
                      <dd>
                        <Link
                          href={order.trackingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-primary hover:underline"
                        >
                          {t("openTracking")}
                        </Link>
                      </dd>
                    </div>
                  ) : null}
                  {order.shippedAt ? (
                    <div>
                      <dt className="text-muted-foreground">{t("shippedAt")}</dt>
                      <dd className="font-medium">{formatOrderDate(order.shippedAt, currentLocale)}</dd>
                    </div>
                  ) : null}
                </dl>
              </div>
            ) : null}

            {digitalItems.length ? (
              <div className="rounded-xl border bg-card p-5">
                <h2 className="text-xl font-semibold">{t("digitalDelivery")}</h2>
                <div className="mt-4 space-y-4 text-sm">
                  {digitalItems.map((item) => (
                    <div key={item.id} className="rounded-md border p-3">
                      <p className="font-medium">{item.productName}</p>
                      {item.digitalDeliveryStatus === "delivered" ? (
                        <dl className="mt-3 space-y-3">
                          {item.digitalDownloadUrl ? (
                            <div>
                              <dt className="text-muted-foreground">{t("downloadLink")}</dt>
                              <dd>
                                <Link
                                  href={item.digitalDownloadUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="font-medium text-primary hover:underline"
                                >
                                  {t("downloadLink")}
                                </Link>
                              </dd>
                            </div>
                          ) : null}
                          {item.digitalLicenseKey ? (
                            <div>
                              <dt className="text-muted-foreground">{t("licenseKey")}</dt>
                              <dd className="whitespace-pre-wrap break-words font-mono text-xs">
                                {item.digitalLicenseKey}
                              </dd>
                            </div>
                          ) : null}
                          {item.digitalExpiresAt ? (
                            <div>
                              <dt className="text-muted-foreground">{t("expiresAt")}</dt>
                              <dd className="font-medium">{formatOrderDate(item.digitalExpiresAt, currentLocale)}</dd>
                            </div>
                          ) : null}
                          {item.digitalDeliveredAt ? (
                            <div>
                              <dt className="text-muted-foreground">{t("deliveredAt")}</dt>
                              <dd className="font-medium">{formatOrderDate(item.digitalDeliveredAt, currentLocale)}</dd>
                            </div>
                          ) : null}
                          {item.digitalDeliveryNote ? (
                            <div>
                              <dt className="text-muted-foreground">{t("deliveryNote")}</dt>
                              <dd className="whitespace-pre-wrap font-medium">{item.digitalDeliveryNote}</dd>
                            </div>
                          ) : null}
                        </dl>
                      ) : (
                        <p className="mt-2 text-muted-foreground">{t("digitalPreparing")}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {serviceItems.length ? (
              <div className="rounded-xl border bg-card p-5">
                <h2 className="text-xl font-semibold">{t("serviceInformation")}</h2>
                <div className="mt-4 space-y-4 text-sm">
                  {serviceItems.map((item) => (
                    <div key={item.id} className="rounded-md border p-3">
                      <p className="font-medium">{item.productName}</p>
                      <dl className="mt-3 space-y-3">
                        <div>
                          <dt className="text-muted-foreground">{t("serviceStatus")}</dt>
                          <dd className="font-medium">
                            {t(`serviceStatuses.${item.serviceStatus || "pending"}`)}
                          </dd>
                        </div>
                        {item.serviceScheduledAt ? (
                          <div>
                            <dt className="text-muted-foreground">{t("scheduledAt")}</dt>
                            <dd className="font-medium">{formatOrderDate(item.serviceScheduledAt, currentLocale)}</dd>
                          </div>
                        ) : null}
                        {item.serviceCompletedAt ? (
                          <div>
                            <dt className="text-muted-foreground">{t("completedAt")}</dt>
                            <dd className="font-medium">{formatOrderDate(item.serviceCompletedAt, currentLocale)}</dd>
                          </div>
                        ) : null}
                        {item.serviceNote ? (
                          <div>
                            <dt className="text-muted-foreground">{t("serviceNote")}</dt>
                            <dd className="whitespace-pre-wrap font-medium">{item.serviceNote}</dd>
                          </div>
                        ) : null}
                      </dl>
                      {!item.serviceScheduledAt && (item.serviceStatus || "pending") === "pending" ? (
                        <p className="mt-2 text-muted-foreground">{t("serviceConfirming")}</p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="rounded-xl border bg-card p-5">
              <div className="flex justify-between text-sm">
                <span>{t("subtotal")}</span>
                <span>{formatOrderAmount(order.subtotalAmount, order.currency, currentLocale)}</span>
              </div>
              <div className="mt-2 flex justify-between text-sm">
                <span>{t("shipping")}</span>
                <span>{formatOrderAmount(order.shippingAmount, order.currency, currentLocale)}</span>
              </div>
              <div className="mt-2 flex justify-between text-sm">
                <span>{t("tax")}</span>
                <span>{formatOrderAmount(order.taxAmount, order.currency, currentLocale)}</span>
              </div>
              <div className="mt-4 flex justify-between border-t pt-4 text-lg font-semibold">
                <span>{t("total")}</span>
                <span>{formatOrderAmount(order.totalAmount, order.currency, currentLocale)}</span>
              </div>
            </div>

            <Button asChild variant="outline" className="w-full">
              <Link href={localePathFor("/account/orders", currentLocale)}>
                {t("backToOrders")}
              </Link>
            </Button>
          </aside>
        </div>
      </section>
    </StorefrontShell>
  );
}
