"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { submitProductReview } from "@/lib/review-actions";
import { useSiteToast } from "@/components/site-toast";

export function ProductReviewForm({
  orderId,
  orderItemId,
  productId,
  backHref,
  labels
}: {
  orderId: string;
  orderItemId: string;
  productId: string;
  backHref: string;
  labels: Record<string, string>;
}) {
  const router = useRouter();
  const { showToast } = useSiteToast();
  const [rating, setRating] = useState("5");
  const [isPending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    formData.set("rating", rating);

    startTransition(async () => {
      const result = await submitProductReview(formData);

      if (!result.ok) {
        const errorMessage =
          result.error === "already_reviewed"
            ? labels.alreadyReviewed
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
        title: labels.reviewSubmitted,
        description: labels.reviewSubmittedDescription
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

      <label className="block space-y-2 text-sm font-medium">
        <span>{labels.reviewTitle}</span>
        <input
          name="title"
          className="h-11 w-full rounded-md border bg-background px-3"
          maxLength={191}
        />
      </label>

      <label className="block space-y-2 text-sm font-medium">
        <span>{labels.reviewContent}</span>
        <textarea
          name="content"
          rows={7}
          required
          className="w-full rounded-md border bg-background px-3 py-2"
        />
      </label>

      <button
        type="submit"
        disabled={isPending}
        className="inline-flex h-11 items-center justify-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? labels.submitting : labels.submitReview}
      </button>
    </form>
  );
}
