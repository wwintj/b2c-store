import { noIndexMetadata } from "@/lib/seo/noindex";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PaymentProofToast, SubmitPaymentProofButton } from "@/components/payment-proof-feedback";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { formatOrderAmount } from "@/lib/order-format";
import { selectManualQrPayment, startPaypalCheckout, startStripeCheckout } from "@/lib/payment-actions";
import { submitPaymentProof } from "@/lib/order-actions";
import { prisma } from "@/lib/prisma";
import { getPaymentSettings, type PaymentProofMode } from "@/lib/settings/payment-settings";

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function ManualPaymentProofPanel({
  order,
  locale,
  returnTo,
  proofMode,
  labels
}: {
  order: {
    id: string;
    paymentStatus: string;
    paymentProofOriginalFileName: string | null;
    paymentProofNote: string | null;
    paymentReviewStatus: string | null;
    paymentReviewNote: string | null;
  };
  locale: Locale;
  returnTo: string;
  proofMode: PaymentProofMode;
  labels: Record<string, string>;
}) {
  if (proofMode === "disabled") {
    return (
      <div className="mt-5 rounded-xl border bg-background p-4 text-left">
        <h3 className="font-semibold">{labels.manualPaymentReview}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{labels.paymentProofDisabledNotice}</p>
      </div>
    );
  }

  return (
    <div className="mt-5 rounded-xl border bg-background p-4 text-left">
      <h3 className="font-semibold">{labels.uploadPaymentProof}</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        {order.paymentReviewStatus === "submitted"
          ? labels.waitingForAdminConfirmation
          : order.paymentReviewStatus === "approved"
            ? labels.paymentConfirmed
            : order.paymentReviewStatus === "rejected"
              ? labels.paymentProofRejected
              : proofMode === "required"
                ? labels.paymentProofRequiredNotice
                : labels.paymentProofOptionalNotice}
      </p>
      {order.paymentReviewStatus === "rejected" && order.paymentReviewNote ? (
        <p className="mt-2 rounded-md bg-red-50 p-3 text-sm text-red-700">{order.paymentReviewNote}</p>
      ) : null}
      {order.paymentProofOriginalFileName ? (
        <p className="mt-3 rounded-md bg-background p-3 text-xs text-muted-foreground">
          {labels.paymentProofFileName}: {order.paymentProofOriginalFileName}
        </p>
      ) : null}
      {order.paymentStatus !== "paid" && order.paymentReviewStatus !== "submitted" ? (
        <form action={submitPaymentProof} className="mt-4 space-y-3">
          <input type="hidden" name="orderId" value={order.id} />
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="returnTo" value={returnTo} />
          <label className="block space-y-2 text-sm">
            <span className="font-medium">{labels.paymentProof}</span>
            <input
              name="paymentProofImage"
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf,.pdf"
              required={proofMode === "required"}
              className="w-full rounded-md border bg-background px-3 py-2"
            />
          </label>
          <label className="block space-y-2 text-sm">
            <span className="font-medium">{labels.paymentProofNote}</span>
            <textarea
              name="paymentProofNote"
              rows={3}
              defaultValue={order.paymentProofNote || ""}
              className="w-full rounded-md border bg-background px-3 py-2"
            />
          </label>
          <SubmitPaymentProofButton label={labels.submitPaymentProof} pendingLabel={labels.submitting} />
          {proofMode === "optional" ? (
            <p className="text-xs text-muted-foreground">{labels.paymentProofSkipNotice}</p>
          ) : null}
        </form>
      ) : null}
    </div>
  );
}

export const metadata = noIndexMetadata;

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
  const selectedMethod = first(query.method);
  const paymentError = first(query.error);
  const proofStatus =
    first(query.proofSubmitted) ? "proofSubmitted" :
      first(query.proofSkipped) ? "proofSkipped" :
        first(query.proofNotFound) ? "proofNotFound" :
          first(query.proofUnauthorized) ? "proofUnauthorized" :
                  first(query.proofAlreadyPaid) ? "proofAlreadyPaid" :
                    first(query.proofOrderStateChanged) ? "proofOrderStateChanged" :
              first(query.proofInvalidPayment) ? "proofInvalidPayment" :
                first(query.proofMissingFile) ? "proofMissingFile" :
                  first(query.proofFileTooLarge) ? "proofFileTooLarge" :
                      first(query.proofInvalidFile) ? "proofInvalidFile" :
                        first(query.couponReservationExpired) ? "couponReservationExpired" :
                      undefined;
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
      paymentProvider: true,
      paymentReference: true,
      paymentProofImageUrl: true,
      paymentProofOriginalFileName: true,
      paymentProofMimeType: true,
      paymentProofNote: true,
      paymentSubmittedAt: true,
      paymentReviewStatus: true,
      paymentReviewNote: true,
      currency: true,
      totalAmount: true,
      deletedAt: true
    }
  });

  if (!order || order.deletedAt) notFound();

  return (
    <StorefrontShell locale={currentLocale}>
      <PaymentProofToast
        status={proofStatus}
        messages={{
          proofSubmitted: t("paymentProofSubmittedSuccessfully"),
          proofSkipped: t("paymentProofSkipped"),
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
      <section className="py-10">
        <div className="mx-auto max-w-2xl rounded-2xl border bg-card p-8 shadow-sm">
          <h1 className="text-3xl font-semibold">{t("paymentMethod")}</h1>
          <p className="mt-2 text-muted-foreground">
            {t("orderNumber")}: {order.orderNumber}
          </p>
          <p className="mt-1 text-lg font-semibold">
            {formatOrderAmount(order.totalAmount, order.currency, currentLocale)}
          </p>

          {paymentError ? (
            <p className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {paymentError === "coupon_reservation_expired"
                ? t("couponReservationExpired")
                : paymentError === "order_state_changed"
                  ? t("orderStateChanged")
                  : t("paymentStartFailed")}
            </p>
          ) : null}

          {order.paymentStatus === "paid" ? (
            <Button asChild className="mt-6">
              <Link href={`${localePathFor("/checkout/success", currentLocale)}?order=${order.id}`}>
                {t("viewOrder")}
              </Link>
            </Button>
          ) : selectedMethod === "alipay" && settings.alipay.enabled && settings.alipay.mode === "manual_qr" ? (
            <div className="mt-6 rounded-xl border bg-muted/30 p-5 text-center">
              <h2 className="text-xl font-semibold">{t("alipay")}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{t("scanToPay")}</p>
              {settings.alipay.qrCodeUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={settings.alipay.qrCodeUrl} alt={t("alipay")} className="mx-auto mt-4 h-56 w-56 rounded-md border bg-white object-contain p-2" />
              ) : null}
              <p className="mt-4 text-sm">{t("scanPaymentNotice")}</p>
              {settings.alipay.paymentInstructions ? (
                <p className="mt-3 rounded-md bg-background p-3 text-sm text-muted-foreground">
                  {settings.alipay.paymentInstructions}
                </p>
              ) : null}
              <p className="mt-3 text-xs text-muted-foreground">{t("manualConfirmationRequired")}</p>
              <ManualPaymentProofPanel
                order={order}
                locale={currentLocale}
                returnTo={`${localePathFor("/checkout/payment", currentLocale)}?order=${order.id}&method=alipay`}
                proofMode={settings.alipay.paymentProofMode}
                labels={{
                  manualPaymentReview: t("manualPaymentReview"),
                  paymentProofDisabledNotice: t("paymentProofDisabledNotice"),
                  uploadPaymentProof: t("uploadPaymentProof"),
                  waitingForAdminConfirmation: t("waitingForAdminConfirmation"),
                  paymentConfirmed: t("paymentConfirmed"),
                  paymentProofRejected: t("paymentProofRejected"),
                  paymentProofRequiredNotice: t("paymentProofRequiredNotice"),
                  paymentProofOptionalNotice: t("paymentProofOptionalNotice"),
                  paymentProofFileName: t("paymentProofFileName"),
                  paymentProof: t("paymentProof"),
                  paymentProofNote: t("paymentProofNote"),
                  submitPaymentProof: t("submitPaymentProof"),
                  submitting: t("submitting"),
                  paymentProofSkipNotice: t("paymentProofSkipNotice")
                }}
              />
            </div>
          ) : selectedMethod === "wechat_pay" && order.currency !== "CNY" ? (
            <div className="mt-6 rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">{t("wechatCnyOnly")}</div>
          ) : selectedMethod === "wechat_pay" && settings.wechatPay.enabled && settings.wechatPay.mode === "manual_qr" ? (
            <div className="mt-6 rounded-xl border bg-muted/30 p-5 text-center">
              <h2 className="text-xl font-semibold">{t("wechatPay")}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{t("scanToPay")}</p>
              {settings.wechatPay.qrCodeUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={settings.wechatPay.qrCodeUrl} alt={t("wechatPay")} className="mx-auto mt-4 h-56 w-56 rounded-md border bg-white object-contain p-2" />
              ) : null}
              <p className="mt-4 text-sm">{t("scanPaymentNotice")}</p>
              {settings.wechatPay.paymentInstructions ? (
                <p className="mt-3 rounded-md bg-background p-3 text-sm text-muted-foreground">
                  {settings.wechatPay.paymentInstructions}
                </p>
              ) : null}
              <p className="mt-3 text-xs text-muted-foreground">{t("manualConfirmationRequired")}</p>
              <ManualPaymentProofPanel
                order={order}
                locale={currentLocale}
                returnTo={`${localePathFor("/checkout/payment", currentLocale)}?order=${order.id}&method=wechat_pay`}
                proofMode={settings.wechatPay.paymentProofMode}
                labels={{
                  manualPaymentReview: t("manualPaymentReview"),
                  paymentProofDisabledNotice: t("paymentProofDisabledNotice"),
                  uploadPaymentProof: t("uploadPaymentProof"),
                  waitingForAdminConfirmation: t("waitingForAdminConfirmation"),
                  paymentConfirmed: t("paymentConfirmed"),
                  paymentProofRejected: t("paymentProofRejected"),
                  paymentProofRequiredNotice: t("paymentProofRequiredNotice"),
                  paymentProofOptionalNotice: t("paymentProofOptionalNotice"),
                  paymentProofFileName: t("paymentProofFileName"),
                  paymentProof: t("paymentProof"),
                  paymentProofNote: t("paymentProofNote"),
                  submitPaymentProof: t("submitPaymentProof"),
                  submitting: t("submitting"),
                  paymentProofSkipNotice: t("paymentProofSkipNotice")
                }}
              />
            </div>
          ) : settings.stripe.enabled || settings.paypal.enabled || settings.alipay.enabled || settings.wechatPay.enabled ? (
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
              {settings.alipay.enabled && settings.alipay.mode === "manual_qr" ? (
                <form action={selectManualQrPayment}>
                  <input type="hidden" name="orderId" value={order.id} />
                  <input type="hidden" name="locale" value={currentLocale} />
                  <input type="hidden" name="provider" value="alipay" />
                  <Button type="submit" className="w-full" variant="outline">{t("alipay")}</Button>
                </form>
              ) : settings.alipay.enabled && settings.alipay.mode === "api" ? (
                <p className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">
                  {t("alipay")}: {t("paymentMethodComingSoon")}
                </p>
              ) : null}
              {settings.wechatPay.enabled && settings.wechatPay.mode === "manual_qr" ? (
                order.currency === "CNY" ? <form action={selectManualQrPayment}>
                  <input type="hidden" name="orderId" value={order.id} />
                  <input type="hidden" name="locale" value={currentLocale} />
                  <input type="hidden" name="provider" value="wechat_pay" />
                  <Button type="submit" className="w-full" variant="outline">{t("wechatPay")}</Button>
                </form> : <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"><Button type="button" className="w-full" variant="outline" disabled>{t("wechatPay")}</Button><p className="mt-2">{t("wechatCnyOnly")}</p></div>
              ) : settings.wechatPay.enabled && settings.wechatPay.mode === "api" ? (
                <p className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">
                  {t("wechatPay")}: {t("paymentMethodComingSoon")}
                </p>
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
