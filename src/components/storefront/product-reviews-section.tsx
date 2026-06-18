import { getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";
import { formatOrderDate } from "@/lib/order-format";

function maskEmail(email: string) {
  const [name, domain] = email.split("@");
  if (!domain) return email;
  return `${name.slice(0, 2)}***@${domain}`;
}

function displayName(review: { name: string | null; email: string | null }, fallback: string) {
  return review.name || (review.email ? maskEmail(review.email) : fallback);
}

function Stars({ rating }: { rating: number }) {
  return (
    <span className="whitespace-nowrap text-amber-500" aria-label={`${rating}/5`}>
      {"★".repeat(rating)}
      <span className="text-muted-foreground">{"☆".repeat(Math.max(0, 5 - rating))}</span>
    </span>
  );
}

export async function ProductReviewsSection({
  productId,
  locale
}: {
  productId: string;
  locale: Locale;
}) {
  const [t, reviews] = await Promise.all([
    getTranslations({ locale, namespace: "reviews" }),
    prisma.productReview.findMany({
      where: {
        productId,
        status: "approved"
      },
      include: {
        editRequests: {
          where: { status: "approved" },
          orderBy: { createdAt: "asc" },
          take: 1
        }
      },
      orderBy: {
        createdAt: "desc"
      }
    })
  ]);
  const averageRating = reviews.length
    ? reviews.reduce((total, review) => total + review.rating, 0) / reviews.length
    : 0;

  return (
    <section className="space-y-5 border-t pt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold">{t("customerReviews")}</h2>
          {reviews.length ? (
            <p className="mt-2 text-sm text-muted-foreground">
              {t("averageRating")}:{" "}
              <span className="font-medium text-foreground">{averageRating.toFixed(1)}/5</span>{" "}
              · {t("basedOnReviews", { count: reviews.length })}
            </p>
          ) : null}
        </div>
        {reviews.length ? <Stars rating={Math.round(averageRating)} /> : null}
      </div>

      {reviews.length ? (
        <div className="space-y-4">
          {reviews.map((review) => (
            <article key={review.id} className="rounded-xl border bg-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <Stars rating={review.rating} />
                  {review.title ? <h3 className="mt-2 font-semibold">{review.title}</h3> : null}
                </div>
                <p className="text-sm text-muted-foreground">
                  {formatOrderDate(review.createdAt, locale)}
                </p>
              </div>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                {review.content}
              </p>
              {review.editRequests[0] ? (
                <div className="mt-4 rounded-lg border bg-muted/30 p-4">
                  <p className="text-sm font-semibold">{t("followUpReview")}</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                    {review.editRequests[0].content}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {formatOrderDate(review.editRequests[0].createdAt, locale)}
                  </p>
                </div>
              ) : null}
              <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
                <span className="font-medium">{displayName(review, t("customer"))}</span>
                {review.isVerifiedPurchase ? (
                  <span className="rounded-full bg-green-50 px-2.5 py-1 text-xs font-medium text-green-700">
                    {t("verifiedPurchase")}
                  </span>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="rounded-xl border bg-muted/30 p-5 text-sm text-muted-foreground">
          {t("noReviewsYet")}
        </p>
      )}
    </section>
  );
}
