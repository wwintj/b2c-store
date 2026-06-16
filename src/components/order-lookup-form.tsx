"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { lookupGuestOrder } from "@/lib/order-lookup-actions";
import type { LookupGuestOrderResult } from "@/lib/order-lookup-actions";
import { formatOrderAmount, formatOrderDate } from "@/lib/order-format";
import type { Locale } from "@/i18n/routing";
import { localePathFor } from "@/i18n/locale-detection";
import { useSiteToast } from "@/components/site-toast";

type LookupOrder = Extract<LookupGuestOrderResult, { ok: true }>["order"];

function formatLookupDate(value: string | null, locale: Locale) {
  return value ? formatOrderDate(new Date(value), locale) : "";
}

export function OrderLookupForm({
  locale,
  isSignedIn,
  labels
}: {
  locale: Locale;
  isSignedIn: boolean;
  labels: Record<string, string>;
}) {
  const [order, setOrder] = useState<LookupOrder | null>(null);
  const [isPending, startTransition] = useTransition();
  const { showToast } = useSiteToast();

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      const result = await lookupGuestOrder(formData);
      if (!result.ok) {
        setOrder(null);
        showToast({
          type: "error",
          title: labels.orderNotFound,
          description: labels.checkOrderAndEmail
        });
        return;
      }

      setOrder(result.order);
      showToast({ type: "success", title: labels.orderFound });
    });
  }

  const physicalItems = order?.items.filter((item) => item.productType === "physical") ?? [];
  const digitalItems = order?.items.filter((item) => item.productType === "digital") ?? [];
  const serviceItems = order?.items.filter((item) => item.productType === "service") ?? [];

  return (
    <div className="space-y-6">
      <form action={handleSubmit} className="rounded-xl border bg-card p-5 shadow-sm">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium">
            {labels.orderNumber}
            <input
              name="orderNumber"
              required
              className="mt-1 h-11 w-full rounded-md border bg-background px-3 text-sm uppercase"
              autoComplete="off"
            />
          </label>
          <label className="text-sm font-medium">
            {labels.email}
            <input
              name="email"
              type="email"
              required
              className="mt-1 h-11 w-full rounded-md border bg-background px-3 text-sm"
              autoComplete="email"
            />
          </label>
        </div>
        <button
          type="submit"
          disabled={isPending}
          className="mt-5 inline-flex h-11 items-center justify-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? labels.findingOrder : labels.findOrder}
        </button>
      </form>

      {isSignedIn ? (
        <div className="rounded-xl border bg-muted/30 p-5 text-sm">
          {labels.accountHint}{" "}
          <Link href={localePathFor("/account/orders", locale)} className="font-medium text-primary hover:underline">
            {labels.myOrders}
          </Link>
        </div>
      ) : null}

      {order ? (
        <section className="space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-xl border bg-card p-5">
              <p className="text-sm text-muted-foreground">{labels.orderNumber}</p>
              <p className="mt-1 font-semibold">{order.orderNumber}</p>
            </div>
            <div className="rounded-xl border bg-card p-5">
              <p className="text-sm text-muted-foreground">{labels.orderStatus}</p>
              <p className="mt-1 font-semibold">{labels[`orderStatus_${order.status}`] ?? order.status}</p>
            </div>
            <div className="rounded-xl border bg-card p-5">
              <p className="text-sm text-muted-foreground">{labels.paymentStatus}</p>
              <p className="mt-1 font-semibold">{labels[`paymentStatus_${order.paymentStatus}`] ?? order.paymentStatus}</p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="space-y-6">
              <div className="rounded-xl border bg-card p-5">
                <h2 className="text-xl font-semibold">{labels.items}</h2>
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
                          {labels.quantity}: {item.quantity}
                        </p>
                        <div className="mt-2 flex justify-between gap-3 text-sm">
                          <span>{formatOrderAmount(item.unitPrice, order.currency, locale)}</span>
                          <span className="font-medium">
                            {formatOrderAmount(item.totalPrice, order.currency, locale)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {digitalItems.length ? (
                <div className="rounded-xl border bg-card p-5">
                  <h2 className="text-xl font-semibold">{labels.digitalDelivery}</h2>
                  <div className="mt-4 space-y-4 text-sm">
                    {digitalItems.map((item) => (
                      <div key={item.id} className="rounded-md border p-3">
                        <p className="font-medium">{item.productName}</p>
                        {item.digitalDeliveryStatus === "delivered" ? (
                          <dl className="mt-3 space-y-3">
                            {item.digitalDownloadUrl ? (
                              <div>
                                <dt className="text-muted-foreground">{labels.downloadLink}</dt>
                                <dd>
                                  <Link href={item.digitalDownloadUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline">
                                    {labels.downloadLink}
                                  </Link>
                                </dd>
                              </div>
                            ) : null}
                            {item.digitalLicenseKey ? (
                              <div>
                                <dt className="text-muted-foreground">{labels.licenseKey}</dt>
                                <dd className="whitespace-pre-wrap break-words font-mono text-xs">
                                  {item.digitalLicenseKey}
                                </dd>
                              </div>
                            ) : null}
                            {item.digitalExpiresAt ? (
                              <div>
                                <dt className="text-muted-foreground">{labels.expiresAt}</dt>
                                <dd className="font-medium">{formatLookupDate(item.digitalExpiresAt, locale)}</dd>
                              </div>
                            ) : null}
                            {item.digitalDeliveryNote ? (
                              <div>
                                <dt className="text-muted-foreground">{labels.deliveryNote}</dt>
                                <dd className="whitespace-pre-wrap font-medium">{item.digitalDeliveryNote}</dd>
                              </div>
                            ) : null}
                          </dl>
                        ) : (
                          <p className="mt-2 text-muted-foreground">{labels.digitalPreparing}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {serviceItems.length ? (
                <div className="rounded-xl border bg-card p-5">
                  <h2 className="text-xl font-semibold">{labels.serviceInformation}</h2>
                  <div className="mt-4 space-y-4 text-sm">
                    {serviceItems.map((item) => (
                      <div key={item.id} className="rounded-md border p-3">
                        <p className="font-medium">{item.productName}</p>
                        <dl className="mt-3 space-y-3">
                          <div>
                            <dt className="text-muted-foreground">{labels.serviceStatus}</dt>
                            <dd className="font-medium">
                              {labels[`serviceStatus_${item.serviceStatus || "pending"}`] ?? item.serviceStatus ?? "pending"}
                            </dd>
                          </div>
                          {item.serviceScheduledAt ? (
                            <div>
                              <dt className="text-muted-foreground">{labels.scheduledAt}</dt>
                              <dd className="font-medium">{formatLookupDate(item.serviceScheduledAt, locale)}</dd>
                            </div>
                          ) : null}
                          {item.serviceCompletedAt ? (
                            <div>
                              <dt className="text-muted-foreground">{labels.completedAt}</dt>
                              <dd className="font-medium">{formatLookupDate(item.serviceCompletedAt, locale)}</dd>
                            </div>
                          ) : null}
                          {item.serviceNote ? (
                            <div>
                              <dt className="text-muted-foreground">{labels.serviceNote}</dt>
                              <dd className="whitespace-pre-wrap font-medium">{item.serviceNote}</dd>
                            </div>
                          ) : null}
                        </dl>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            <aside className="space-y-6">
              <div className="rounded-xl border bg-card p-5">
                <h2 className="text-xl font-semibold">{labels.shippingInformation}</h2>
                <dl className="mt-4 space-y-3 text-sm">
                  <div>
                    <dt className="text-muted-foreground">{labels.placedAt}</dt>
                    <dd className="font-medium">{formatLookupDate(order.createdAt, locale)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">{labels.name}</dt>
                    <dd className="font-medium">{order.name}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">{labels.email}</dt>
                    <dd className="font-medium">{order.email}</dd>
                  </div>
                  {order.phone ? (
                    <div>
                      <dt className="text-muted-foreground">{labels.phone}</dt>
                      <dd className="font-medium">{order.phone}</dd>
                    </div>
                  ) : null}
                  <div>
                    <dt className="text-muted-foreground">{labels.address}</dt>
                    <dd className="font-medium">
                      {[order.shippingAddress, order.shippingCity, order.shippingState, order.shippingCountry, order.shippingZip]
                        .filter(Boolean)
                        .join(", ")}
                    </dd>
                  </div>
                </dl>
              </div>

              {physicalItems.length && (order.trackingCarrier || order.trackingNumber || order.trackingUrl || order.shippedAt) ? (
                <div className="rounded-xl border bg-card p-5">
                  <h2 className="text-xl font-semibold">{labels.fulfillmentInformation}</h2>
                  <dl className="mt-4 space-y-3 text-sm">
                    {order.trackingCarrier ? (
                      <div>
                        <dt className="text-muted-foreground">{labels.trackingCarrier}</dt>
                        <dd className="font-medium">{order.trackingCarrier}</dd>
                      </div>
                    ) : null}
                    {order.trackingNumber ? (
                      <div>
                        <dt className="text-muted-foreground">{labels.trackingNumber}</dt>
                        <dd className="font-medium">{order.trackingNumber}</dd>
                      </div>
                    ) : null}
                    {order.trackingUrl ? (
                      <div>
                        <dt className="text-muted-foreground">{labels.trackingLink}</dt>
                        <dd>
                          <Link href={order.trackingUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline">
                            {labels.openTracking}
                          </Link>
                        </dd>
                      </div>
                    ) : null}
                    {order.shippedAt ? (
                      <div>
                        <dt className="text-muted-foreground">{labels.shippedAt}</dt>
                        <dd className="font-medium">{formatLookupDate(order.shippedAt, locale)}</dd>
                      </div>
                    ) : null}
                  </dl>
                </div>
              ) : null}

              <div className="rounded-xl border bg-card p-5">
                <div className="flex justify-between text-sm">
                  <span>{labels.subtotal}</span>
                  <span>{formatOrderAmount(order.subtotalAmount, order.currency, locale)}</span>
                </div>
                <div className="mt-2 flex justify-between text-sm">
                  <span>{labels.shipping}</span>
                  <span>{formatOrderAmount(order.shippingAmount, order.currency, locale)}</span>
                </div>
                <div className="mt-2 flex justify-between text-sm">
                  <span>{labels.tax}</span>
                  <span>{formatOrderAmount(order.taxAmount, order.currency, locale)}</span>
                </div>
                {Number(order.discountAmount) > 0 ? (
                  <div className="mt-2 flex justify-between text-sm text-green-700">
                    <span>
                      {labels.discount}
                      {order.couponCode ? ` (${order.couponCode})` : ""}
                    </span>
                    <span>-{formatOrderAmount(order.discountAmount, order.currency, locale)}</span>
                  </div>
                ) : null}
                <div className="mt-4 flex justify-between border-t pt-4 text-lg font-semibold">
                  <span>{labels.total}</span>
                  <span>{formatOrderAmount(order.totalAmount, order.currency, locale)}</span>
                </div>
              </div>
            </aside>
          </div>
        </section>
      ) : null}
    </div>
  );
}
