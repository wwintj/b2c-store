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

const FOLLOW_UP_WINDOW_DAYS = 180;

function isWithinFollowUpWindow(orderUpdatedAt?: Date | null) {
  if (!orderUpdatedAt) {
    return false;
  }

  return Date.now() <= orderUpdatedAt.getTime() + FOLLOW_UP_WINDOW_DAYS * 24 * 60 * 60 * 1000;
}

export default async function EditProductReviewPage({
  params
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  const currentLocale = locale as Locale;
  const [session, t] = await Promise.all([
    auth(),
    getTranslations({ locale, namespace: "reviews" })
  ]);

  if (!session?.user?.id) {
    notFound();
  }

  const review = await prisma.productReview.findFirst({
    where: {
      id,
      userId: session.user.id
    },
    include: {
      order: {
        select: {
          id: true,
          status: true,
          paymentStatus: true,
          updatedAt: true
        }
      },
      product: {
        select: {
          id: true,
          slug: true,
          translations: {
            where: { locale },
            select: { name: true },
            take: 1
          }
        }
      },
      editRequests: {
        orderBy: { createdAt: "desc" }
      }
    }
  });

  if (!review) {
    notFound();
  }

  const latestFollowUp = review.editRequests[0];
  const canFollowUp =
    review.status === "approved" &&
    review.order?.status === "completed" &&
    review.order.paymentStatus === "paid" &&
    isWithinFollowUpWindow(review.order.updatedAt) &&
    !latestFollowUp;
  const backHref = localePathFor("/account/reviews", currentLocale);

  return (
    <StorefrontShell locale={currentLocale}>
      <section className="mx-auto max-w-3xl space-y-6 py-10">
        <Link href={backHref} className="text-sm text-muted-foreground hover:text-foreground">
          ← {t("backToReviews")}
        </Link>
        <div>
          <h1 className="text-3xl font-semibold">{t("followUpReview")}</h1>
          <p className="mt-2 text-muted-foreground">{review.product.translations[0]?.name || review.product.slug}</p>
        </div>

        {latestFollowUp ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-800">
            {t(`followUpStatuses.${latestFollowUp.status}`)}
          </div>
        ) : null}

        {!canFollowUp ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-800">
            {review.status !== "approved"
              ? t("reviewNotApproved")
              : review.order?.status !== "completed"
                ? t("orderNotCompleted")
                : review.order.paymentStatus !== "paid"
                  ? t("paymentNotCompleted")
                  : !isWithinFollowUpWindow(review.order.updatedAt)
                    ? t("followUpPeriodExpired")
                    : t("followUpAlreadyExists")}
          </div>
        ) : (
          <ProductReviewForm
            mode="followUp"
            reviewId={review.id}
            orderId={review.order?.id || ""}
            orderItemId={review.orderItemId || ""}
            productId={review.productId}
            backHref={backHref}
            initialRating={review.rating}
            initialTitle={review.title || ""}
            initialContent={review.content}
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
