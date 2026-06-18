import { noIndexMetadata } from "@/lib/seo/noindex";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { ProductReviewForm } from "@/components/product-review-form";
import { StorefrontShell } from "@/components/storefront-shell";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";

export const metadata = noIndexMetadata;

export const dynamic = "force-dynamic";
export const revalidate = 0;

const REVIEW_WINDOW_DAYS = 90;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function NewProductReviewPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  const currentLocale = locale as Locale;
  const [session, t] = await Promise.all([
    auth(),
    getTranslations({ locale, namespace: "reviews" })
  ]);

  if (!session?.user?.id) {
    notFound();
  }

  const orderId = first(query.orderId);
  const productId = first(query.productId);
  const orderItemId = first(query.orderItemId);

  if (!orderId || !productId || !orderItemId) {
    notFound();
  }

  const order = await prisma.order.findFirst({
    where: {
      id: orderId,
      userId: session.user.id,
      deletedAt: null
    },
    include: {
      items: {
        where: {
          id: orderItemId,
          productId
        }
      }
    }
  });
  const item = order?.items[0];
  if (!order || !item) {
    notFound();
  }
  const reviewPeriodExpired =
    order.status === "completed" &&
    Date.now() > order.updatedAt.getTime() + REVIEW_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  const canReview = order.status === "completed" && order.paymentStatus === "paid" && !reviewPeriodExpired;

  const existingReview = await prisma.productReview.findFirst({
    where: {
      productId,
      orderItemId,
      userId: session.user.id
    },
    select: { id: true }
  });

  if (existingReview) {
    notFound();
  }

  const backHref = localePathFor(`/account/orders/${orderId}`, currentLocale);

  return (
    <StorefrontShell locale={currentLocale}>
      <section className="mx-auto max-w-3xl space-y-6 py-10">
        <Link href={backHref} className="text-sm text-muted-foreground hover:text-foreground">
          ← {t("backToOrder")}
        </Link>
        <div>
          <h1 className="text-3xl font-semibold">{t("writeReview")}</h1>
          <p className="mt-2 text-muted-foreground">{item.productName}</p>
        </div>
        {!canReview ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-800">
            {order.status !== "completed"
              ? t("orderNotCompleted")
              : order.paymentStatus !== "paid"
                ? t("paymentNotCompleted")
                : t("reviewPeriodExpired")}
          </div>
        ) : (
          <ProductReviewForm
            orderId={orderId}
            orderItemId={orderItemId}
            productId={productId}
            backHref={backHref}
            labels={{
              rating: t("rating"),
              reviewTitle: t("reviewTitle"),
              reviewContent: t("reviewContent"),
              submitReview: t("submitReview"),
              submitFollowUp: t("submitFollowUp"),
              submitting: t("submitting"),
              reviewSubmitted: t("reviewSubmitted"),
              reviewSubmittedDescription: t("reviewSubmittedDescription"),
              followUpSubmitted: t("followUpSubmitted"),
              followUpSubmittedDescription: t("followUpSubmittedDescription"),
              submitFailed: t("submitFailed"),
              alreadyReviewed: t("alreadyReviewed"),
              onlyPurchased: t("onlyPurchased"),
              orderNotCompleted: t("orderNotCompleted"),
              paymentNotCompleted: t("paymentNotCompleted"),
              reviewPeriodExpired: t("reviewPeriodExpired"),
              followUpPeriodExpired: t("followUpPeriodExpired"),
              followUpAlreadyExists: t("followUpAlreadyExists"),
              reviewNotApproved: t("reviewNotApproved"),
              followUpContent: t("followUpContent")
            }}
          />
        )}
      </section>
    </StorefrontShell>
  );
}
