"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { submitProductReview, submitProductReviewEditRequest } from "@/lib/review-actions";
import { useSiteToast } from "@/components/site-toast";

export function ProductReviewForm({
  orderId,
  orderItemId,
  productId,
  reviewId,
  backHref,
  labels,
  initialRating = 5,
  initialTitle = "",
  initialContent = "",
  mode = "create"
}: {
  orderId: string;
  orderItemId: string;
  productId: string;
  reviewId?: string;
  backHref: string;
  labels: Record<string, string>;
  initialRating?: number;
  initialTitle?: string;
  initialContent?: string;
  mode?: "create" | "followUp";
}) {
  const router = useRouter();
  const { showToast } = useSiteToast();
  const [rating, setRating] = useState(String(initialRating));
  const [isPending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    formData.set("rating", rating);

    startTransition(async () => {
      const result = mode === "followUp"
        ? await submitProductReviewEditRequest(formData)
        : await submitProductReview(formData);

      if (!result.ok) {
        const errorMessage =
          result.error === "already_reviewed"
            ? labels.alreadyReviewed
            : result.error === "payment_not_completed"
              ? labels.paymentNotCompleted
            : result.error === "review_period_expired"
              ? labels.reviewPeriodExpired
            : result.error === "follow_up_period_expired"
              ? labels.followUpPeriodExpired
            : result.error === "follow_up_already_exists"
              ? labels.followUpAlreadyExists
            : result.error === "review_not_approved"
              ? labels.reviewNotApproved
            : result.error === "order_not_completed"
              ? labels.orderNotCompleted
              : result.error === "not_found"
                ? labels.submitFailed
            : result.error === "not_allowed"
              ? labels.onlyPurchased
              : labels.submitFailed;

        showToast({
          type: "error",
          title: labels.submitFailed,
          description: errorMessage
        });
        return;
      }

      showToast({
        type: "success",
        title: mode === "followUp" ? labels.followUpSubmitted : labels.reviewSubmitted,
        description: mode === "followUp" ? labels.followUpSubmittedDescription : labels.reviewSubmittedDescription
      });
      router.push(backHref);
      router.refresh();
    });
  }

  return (
    <form action={handleSubmit} className="space-y-5 rounded-xl border bg-card p-6 shadow-sm">
      <input type="hidden" name="orderId" value={orderId} />
      <input type="hidden" name="orderItemId" value={orderItemId} />
      <input type="hidden" name="productId" value={productId} />
      {reviewId ? <input type="hidden" name="reviewId" value={reviewId} /> : null}

      {mode === "create" ? (
        <label className="block space-y-2 text-sm font-medium">
          <span>{labels.rating}</span>
          <select
            value={rating}
            onChange={(event) => setRating(event.target.value)}
            className="h-11 w-full rounded-md border bg-background px-3"
            required
          >
            {[5, 4, 3, 2, 1].map((value) => (
              <option key={value} value={value}>
                {"★".repeat(value)} ({value}/5)
              </option>
            ))}
          </select>
        </label>
      ) : null}

      {mode === "create" ? (
        <label className="block space-y-2 text-sm font-medium">
          <span>{labels.reviewTitle}</span>
          <input
            name="title"
            defaultValue={initialTitle}
            className="h-11 w-full rounded-md border bg-background px-3"
            maxLength={191}
          />
        </label>
      ) : null}

      <label className="block space-y-2 text-sm font-medium">
        <span>{mode === "followUp" ? labels.followUpContent : labels.reviewContent}</span>
        <textarea
          name="content"
          rows={7}
          required
          defaultValue={mode === "followUp" ? "" : initialContent}
          className="w-full rounded-md border bg-background px-3 py-2"
        />
      </label>

      <button
        type="submit"
        disabled={isPending}
        className="inline-flex h-11 items-center justify-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? labels.submitting : mode === "followUp" ? labels.submitFollowUp : labels.submitReview}
      </button>
    </form>
  );
}
