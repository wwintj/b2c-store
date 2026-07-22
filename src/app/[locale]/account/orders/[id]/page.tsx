import { noIndexMetadata } from "@/lib/seo/noindex";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { PaymentProofToast, SubmitPaymentProofButton } from "@/components/payment-proof-feedback";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { submitPaymentProof } from "@/lib/order-actions";
import { formatOrderAmount, formatOrderDate } from "@/lib/order-format";
import { prisma } from "@/lib/prisma";

export const metadata = noIndexMetadata;

export const dynamic = "force-dynamic";
export const revalidate = 0;

const REVIEW_WINDOW_DAYS = 90;
const FOLLOW_UP_WINDOW_DAYS = 180;

function isWithinDays(date: Date, days: number) {
  return Date.now() <= date.getTime() + days * 24 * 60 * 60 * 1000;
}

export default async function OrderDetailPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ locale, id }, query] = await Promise.all([params, searchParams]);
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
  const reviewableItems = order.items.filter((item) => item.productId);
  const existingReviews = reviewableItems.length
    ? await prisma.productReview.findMany({
        where: {
          userId: session.user.id,
          orderItemId: {
            in: reviewableItems.map((item) => item.id)
          }
        },
        select: {
          id: true,
          orderItemId: true,
          rating: true,
          title: true,
          content: true,
          status: true,
          editRequests: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: {
              id: true,
              content: true,
              status: true,
              createdAt: true
            }
          }
        }
      })
    : [];
  const reviewsByOrderItemId = new Map(
    existingReviews
      .filter((review) => review.orderItemId)
      .map((review) => [review.orderItemId as string, review])
  );
  const reviewPeriodExpired = order.status === "completed" && !isWithinDays(order.updatedAt, REVIEW_WINDOW_DAYS);
  const followUpPeriodExpired = order.status === "completed" && !isWithinDays(order.updatedAt, FOLLOW_UP_WINDOW_DAYS);
  const canReviewOrder = order.status === "completed" && order.paymentStatus === "paid" && !reviewPeriodExpired;
  const physicalItems = order.items.filter((item) => item.productType === "physical");
  const digitalItems = order.items.filter((item) => item.productType === "digital");
  const serviceItems = order.items.filter((item) => item.productType === "service");
  const firstQuery = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] : value;
  const proofStatus =
    firstQuery(query.proofSubmitted) ? "proofSubmitted" :
      firstQuery(query.proofNotFound) ? "proofNotFound" :
        firstQuery(query.proofUnauthorized) ? "proofUnauthorized" :
          firstQuery(query.proofAlreadyPaid) ? "proofAlreadyPaid" :
            firstQuery(query.proofOrderStateChanged) ? "proofOrderStateChanged" :
            firstQuery(query.proofInvalidPayment) ? "proofInvalidPayment" :
              firstQuery(query.proofMissingFile) ? "proofMissingFile" :
                firstQuery(query.proofFileTooLarge) ? "proofFileTooLarge" :
                  firstQuery(query.proofInvalidFile) ? "proofInvalidFile" :
                    firstQuery(query.couponReservationExpired) ? "couponReservationExpired" :
                    undefined;
  const isManualQrOrder =
    order.paymentReference === "manual_qr" &&
    (order.paymentProvider === "alipay" || order.paymentProvider === "wechat_pay");

  return (
    <StorefrontShell locale={currentLocale}>
      <PaymentProofToast
        status={proofStatus}
        messages={{
          proofSubmitted: t("paymentProofSubmittedSuccessfully"),
          proofNotFound: t("failedToSubmitPaymentProof"),
          proofUnauthorized: t("failedToSubmitPaymentProof"),
          proofAlreadyPaid: t("paymentConfirmed"),
          proofOrderStateChanged: t("orderStateChanged"),
          proofInvalidPayment: t("failedToSubmitPaymentProof"),
          proofMissingFile: t("pleaseUploadPaymentScreenshot"),
          proofFileTooLarge: t("paymentProofFileTooLarge"),
          proofInvalidFile: t("paymentProofInvalidFile"),
          couponReservationExpired: t("couponReservationExpired"),
          failed: t("failedToSubmitPaymentProof")
        }}
      />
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

        {isManualQrOrder ? (
          <div className="rounded-xl border bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold">{t("paymentProof")}</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {order.paymentReviewStatus === "submitted"
                    ? t("waitingForAdminConfirmation")
                    : order.paymentReviewStatus === "approved"
                      ? t("paymentConfirmed")
                      : order.paymentReviewStatus === "rejected"
                        ? t("paymentProofRejected")
                        : t("pleaseUploadPaymentScreenshot")}
                </p>
              </div>
              <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium">
                {t(`paymentReviewStatuses.${order.paymentReviewStatus || "none"}`)}
              </span>
            </div>
            {order.paymentReviewStatus === "rejected" && order.paymentReviewNote ? (
              <p className="mt-3 rounded-md bg-red-50 p-3 text-sm text-red-700">{order.paymentReviewNote}</p>
            ) : null}
            {order.paymentProofImageUrl ? (
              <div className="mt-4">
                <p className="mb-2 text-sm font-medium">{t("submittedPaymentProof")}</p>
                {order.paymentProofOriginalFileName ? (
                  <p className="mb-2 text-xs text-muted-foreground">
                    {t("paymentProofFileName")}: {order.paymentProofOriginalFileName}
                  </p>
                ) : null}
                {order.paymentProofMimeType === "application/pdf" ? (
                  <Link
                    href={order.paymentProofImageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted"
                  >
                    {t("viewPaymentProof")}
                  </Link>
                ) : (
                  <Link href={order.paymentProofImageUrl} target="_blank" rel="noopener noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={order.paymentProofImageUrl}
                      alt={t("paymentProof")}
                      className="max-h-64 rounded-lg border object-contain"
                    />
                  </Link>
                )}
              </div>
            ) : null}
            {order.paymentStatus !== "paid" && order.paymentReviewStatus !== "submitted" ? (
              <form action={submitPaymentProof} className="mt-5 grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <input type="hidden" name="orderId" value={order.id} />
                <input type="hidden" name="locale" value={currentLocale} />
                <input
                  type="hidden"
                  name="returnTo"
                  value={localePathFor(`/account/orders/${order.id}`, currentLocale)}
                />
                <label className="block space-y-2 text-sm">
                  <span className="font-medium">{t("paymentProof")}</span>
                  <input
                    name="paymentProofImage"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf,.pdf"
                    required
                    className="w-full rounded-md border bg-background px-3 py-2"
                  />
                </label>
                <label className="block space-y-2 text-sm">
                  <span className="font-medium">{t("paymentProofNote")}</span>
                  <textarea
                    name="paymentProofNote"
                    rows={3}
                    defaultValue={order.paymentProofNote || ""}
                    className="w-full rounded-md border bg-background px-3 py-2"
                  />
                </label>
                <div className="md:col-span-2">
                  <SubmitPaymentProofButton label={t("submitPaymentProof")} pendingLabel={t("submitting")} />
                </div>
              </form>
            ) : null}
          </div>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-6">
            <div className="rounded-xl border bg-card p-5">
              <h2 className="text-xl font-semibold">{t("items")}</h2>
              <div className="mt-5 space-y-4">
                {order.items.map((item) => {
                  const review = reviewsByOrderItemId.get(item.id);
                  const followUp = review?.editRequests[0];
                  const reviewUnavailableMessage =
                    order.status !== "completed"
                      ? t("availableAfterOrderCompletion")
                      : order.paymentStatus !== "paid"
                        ? t("paymentNotCompleted")
                        : t("reviewPeriodExpired");

                  return (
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

                        {item.productId && review ? (
                          <div className="mt-3 space-y-2">
                            <div className="rounded-md border bg-muted/30 p-3 text-sm">
                              <p className="font-medium">{t("yourReview")}</p>
                              <p className="mt-1 text-amber-500">{"★".repeat(review.rating)}</p>
                              {review.title ? <p className="mt-1 font-medium">{review.title}</p> : null}
                              <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{review.content}</p>
                              <p className="mt-2 text-xs text-muted-foreground">
                                {t("status")}: {t(`reviewStatuses.${review.status}`)}
                              </p>
                              {followUp ? (
                                <p className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                                  {t(`followUpStatuses.${followUp.status}`)}
                                </p>
                              ) : review.status === "approved" && !followUpPeriodExpired ? (
                                <Button asChild size="sm" variant="outline" className="mt-3">
                                  <Link href={localePathFor(`/account/reviews/${review.id}/edit`, currentLocale)}>
                                    {t("addFollowUpReview")}
                                  </Link>
                                </Button>
                              ) : review.status === "approved" ? (
                                <p className="mt-2 text-xs text-muted-foreground">{t("followUpPeriodExpired")}</p>
                              ) : null}
                            </div>
                            <Button asChild size="sm" variant="outline">
                              <Link href={localePathFor("/account/reviews", currentLocale)}>
                                {t("myReviews")}
                              </Link>
                            </Button>
                          </div>
                        ) : item.productId && canReviewOrder ? (
                          <Button asChild size="sm" variant="outline" className="mt-3">
                            <Link
                              href={`${localePathFor("/account/reviews/new", currentLocale)}?orderId=${encodeURIComponent(order.id)}&productId=${encodeURIComponent(item.productId)}&orderItemId=${encodeURIComponent(item.id)}`}
                            >
                              {t("writeReview")}
                            </Link>
                          </Button>
                        ) : item.productId ? (
                          <p className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                            {reviewUnavailableMessage}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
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
              {Number(order.discountAmount) > 0 ? (
                <div className="mt-2 flex justify-between text-sm text-green-700">
                  <span>
                    {t("discount")}
                    {order.couponCode ? ` (${order.couponCode})` : ""}
                  </span>
                  <span>-{formatOrderAmount(order.discountAmount, order.currency, currentLocale)}</span>
                </div>
              ) : null}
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
