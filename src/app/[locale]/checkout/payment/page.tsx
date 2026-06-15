import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { formatOrderAmount } from "@/lib/order-format";
import { selectManualQrPayment, startPaypalCheckout, startStripeCheckout } from "@/lib/payment-actions";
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
  const selectedMethod = first(query.method);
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
            </div>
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
                <form action={selectManualQrPayment}>
                  <input type="hidden" name="orderId" value={order.id} />
                  <input type="hidden" name="locale" value={currentLocale} />
                  <input type="hidden" name="provider" value="wechat_pay" />
                  <Button type="submit" className="w-full" variant="outline">{t("wechatPay")}</Button>
                </form>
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
