import { getTranslations } from "next-intl/server";
import { auth } from "@/auth";
import { OrderLookupForm } from "@/components/order-lookup-form";
import { StorefrontShell } from "@/components/storefront-shell";
import type { Locale } from "@/i18n/routing";
import { buildNoIndexMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata = buildNoIndexMetadata("Order lookup");

export default async function OrderLookupPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const currentLocale = locale as Locale;
  const [t, session] = await Promise.all([
    getTranslations({ locale, namespace: "orderLookup" }),
    auth()
  ]);

  const labels = {
    orderNumber: t("orderNumber"),
    email: t("email"),
    findOrder: t("findOrder"),
    findingOrder: t("findingOrder"),
    orderFound: t("orderFound"),
    orderNotFound: t("orderNotFound"),
    checkOrderAndEmail: t("checkOrderAndEmail"),
    accountHint: t("accountHint"),
    myOrders: t("myOrders"),
    orderStatus: t("orderStatus"),
    paymentStatus: t("paymentStatus"),
    fulfillmentInformation: t("fulfillmentInformation"),
    shippingInformation: t("shippingInformation"),
    digitalDelivery: t("digitalDelivery"),
    serviceInformation: t("serviceInformation"),
    placedAt: t("placedAt"),
    name: t("name"),
    phone: t("phone"),
    address: t("address"),
    items: t("items"),
    quantity: t("quantity"),
    subtotal: t("subtotal"),
    shipping: t("shipping"),
    tax: t("tax"),
    discount: t("discount"),
    total: t("total"),
    trackingCarrier: t("trackingCarrier"),
    trackingNumber: t("trackingNumber"),
    trackingLink: t("trackingLink"),
    openTracking: t("openTracking"),
    shippedAt: t("shippedAt"),
    downloadLink: t("downloadLink"),
    licenseKey: t("licenseKey"),
    expiresAt: t("expiresAt"),
    deliveryNote: t("deliveryNote"),
    digitalPreparing: t("digitalPreparing"),
    serviceStatus: t("serviceStatus"),
    scheduledAt: t("scheduledAt"),
    completedAt: t("completedAt"),
    serviceNote: t("serviceNote"),
    orderStatus_pending: t("statuses.pending"),
    orderStatus_confirmed: t("statuses.confirmed"),
    orderStatus_shipped: t("statuses.shipped"),
    orderStatus_completed: t("statuses.completed"),
    orderStatus_cancelled: t("statuses.cancelled"),
    paymentStatus_unpaid: t("paymentStatuses.unpaid"),
    paymentStatus_paid: t("paymentStatuses.paid"),
    paymentStatus_refunded: t("paymentStatuses.refunded"),
    serviceStatus_pending: t("serviceStatuses.pending"),
    serviceStatus_scheduled: t("serviceStatuses.scheduled"),
    serviceStatus_completed: t("serviceStatuses.completed"),
    serviceStatus_cancelled: t("serviceStatuses.cancelled")
  };

  return (
    <StorefrontShell locale={currentLocale}>
      <section className="space-y-8 py-10">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-semibold">{t("title")}</h1>
          <p className="mt-3 text-muted-foreground">{t("description")}</p>
        </div>
        <OrderLookupForm
          locale={currentLocale}
          isSignedIn={Boolean(session?.user)}
          labels={labels}
        />
      </section>
    </StorefrontShell>
  );
}
