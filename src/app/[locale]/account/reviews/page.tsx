import { noIndexMetadata } from "@/lib/seo/noindex";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { StorefrontShell } from "@/components/storefront-shell";
import { Button } from "@/components/ui/button";
import { localePathFor } from "@/i18n/locale-detection";
import type { Locale } from "@/i18n/routing";
import { formatOrderDate } from "@/lib/order-format";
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

function statusLabel(status: string, labels: Record<string, string>) {
  return labels[status] ?? status;
}

export default async function AccountReviewsPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const currentLocale = locale as Locale;
  const [session, t] = await Promise.all([
    auth(),
    getTranslations({ locale, namespace: "reviews" })
  ]);

  if (!session?.user?.id) {
    notFound();
  }

  const reviews = await prisma.productReview.findMany({
    where: { userId: session.user.id },
    include: {
      product: {
        select: {
          slug: true,
          translations: {
            where: { locale },
            select: { name: true, slug: true },
            take: 1
          }
        }
      },
      order: {
        select: {
          orderNumber: true,
          createdAt: true,
          updatedAt: true,
          status: true,
          paymentStatus: true
        }
      },
      editRequests: {
        orderBy: { createdAt: "desc" },
        take: 1
      }
    },
    orderBy: { createdAt: "desc" }
  });

  const labels = {
    pending: t("statusPending"),
    approved: t("statusApproved"),
    hidden: t("statusHidden"),
    rejected: t("statusRejected")
  };

  return (
    <StorefrontShell locale={currentLocale}>
      <section className="mx-auto max-w-5xl space-y-6 py-10">
        <div>
          <h1 className="text-3xl font-semibold">{t("myReviews")}</h1>
          <p className="mt-2 text-muted-foreground">{t("myReviewsDescription")}</p>
        </div>

        {reviews.length ? (
          <div className="space-y-4">
            {reviews.map((review) => {
              const latestEdit = review.editRequests[0];
              const productName = review.product.translations[0]?.name || review.product.slug;
              const canFollowUp =
                review.status === "approved" &&
                review.order?.status === "completed" &&
                review.order.paymentStatus === "paid" &&
                isWithinFollowUpWindow(review.order.updatedAt) &&
                !latestEdit;

              return (
                <article key={review.id} className="rounded-xl border bg-card p-5">
                  <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                    <div>
                      <p className="font-semibold">{productName}</p>
                      <p className="mt-1 text-amber-500">{"★".repeat(review.rating)}</p>
                      {review.title ? <h2 className="mt-2 font-medium">{review.title}</h2> : null}
                      <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-sm text-muted-foreground">
                        {review.content}
                      </p>
                      {review.order?.orderNumber ? (
                        <p className="mt-2 text-xs text-muted-foreground">
                          {t("orderNumber")}: {review.order.orderNumber}
                        </p>
                      ) : null}
                    </div>
                    <div className="space-y-2 text-sm md:text-right">
                      <p>
                        {t("status")}:{" "}
                        <span className="font-medium">{statusLabel(review.status, labels)}</span>
                      </p>
                      {latestEdit ? (
                        <p>
                          {t("followUpReview")}:{" "}
                          <span className="font-medium">{statusLabel(latestEdit.status, labels)}</span>
                        </p>
                      ) : null}
                      <p className="text-muted-foreground">{formatOrderDate(review.createdAt, currentLocale)}</p>
                    </div>
                  </div>

                  {latestEdit ? (
                    <div className="mt-4 rounded-md border bg-muted/30 px-3 py-2 text-sm">
                      <p className="font-medium">{t("followUpReview")}</p>
                      <p className="mt-1 text-muted-foreground">{t(`followUpStatuses.${latestEdit.status}`)}</p>
                      <p className="mt-2 whitespace-pre-wrap text-muted-foreground">{latestEdit.content}</p>
                      {latestEdit.status === "rejected" && latestEdit.adminNote ? (
                        <p className="mt-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-red-700">
                          {latestEdit.adminNote}
                        </p>
                      ) : null}
                    </div>
                  ) : null}

                  {latestEdit?.status === "pending" ? (
                    <p className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                      {t("followUpPending")}
                    </p>
                  ) : null}

                  <div className="mt-4 flex flex-wrap gap-3">
                    <Button asChild variant="outline" size="sm">
                      <Link href={localePathFor(`/products/${review.product.translations[0]?.slug || review.product.slug}`, currentLocale)}>
                        {t("viewProduct")}
                      </Link>
                    </Button>
                    {canFollowUp ? (
                      <Button asChild size="sm">
                        <Link href={localePathFor(`/account/reviews/${review.id}/edit`, currentLocale)}>
                          {t("addFollowUpReview")}
                        </Link>
                      </Button>
                    ) : !latestEdit && review.status === "approved" ? (
                      <span className="inline-flex h-9 items-center rounded-md border px-3 text-sm text-muted-foreground">
                        {t("followUpPeriodExpired")}
                      </span>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border bg-card p-8 text-center text-muted-foreground">
            {t("noOwnReviews")}
          </div>
        )}
      </section>
    </StorefrontShell>
  );
}
