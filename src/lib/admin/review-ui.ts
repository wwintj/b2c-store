export const reviewStatuses = ["pending", "approved", "hidden", "rejected"] as const;

export type ReviewStatus = (typeof reviewStatuses)[number];
export type ReviewVerifiedFilter = "yes" | "no";
export type ReviewFollowUpFilter = "pending" | "none";

export type ReviewListFilters = {
  status?: ReviewStatus;
  rating?: 1 | 2 | 3 | 4 | 5;
  verified?: ReviewVerifiedFilter;
  followUp?: ReviewFollowUpFilter;
  q: string;
  page: number;
};

export const reviewStatusLabels: Record<ReviewStatus, string> = {
  pending: "待审核",
  approved: "已通过",
  hidden: "已隐藏",
  rejected: "已拒绝"
};

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function isReviewStatus(value: string | undefined): value is ReviewStatus {
  return Boolean(value && reviewStatuses.includes(value as ReviewStatus));
}

export function reviewStatusLabel(status: string) {
  return isReviewStatus(status) ? reviewStatusLabels[status] : "未知状态";
}

export function reviewStatusBadgeClass(status: string) {
  if (status === "pending") return "border-amber-200 bg-amber-50 text-amber-800";
  if (status === "approved") return "border-emerald-200 bg-emerald-50 text-emerald-800";
  if (status === "rejected") return "border-red-200 bg-red-50 text-red-800";
  return "border-slate-200 bg-slate-100 text-slate-700";
}

export function parseReviewListFilters(
  query: Record<string, string | string[] | undefined>
): ReviewListFilters {
  const statusValue = first(query.status);
  const ratingValue = Number(first(query.rating));
  const verifiedValue = first(query.verified);
  const followUpValue = first(query.followUp);
  const pageValue = Number(first(query.page));

  return {
    status: isReviewStatus(statusValue) ? statusValue : undefined,
    rating: Number.isInteger(ratingValue) && ratingValue >= 1 && ratingValue <= 5
      ? ratingValue as ReviewListFilters["rating"]
      : undefined,
    verified: verifiedValue === "yes" || verifiedValue === "no" ? verifiedValue : undefined,
    followUp: followUpValue === "pending" || followUpValue === "none" ? followUpValue : undefined,
    q: (first(query.q) ?? "").trim(),
    page: Number.isInteger(pageValue) && pageValue > 0 ? pageValue : 1
  };
}

export function buildReviewListHref(filters: Partial<ReviewListFilters>) {
  const params = new URLSearchParams();
  if (filters.status) params.set("status", filters.status);
  if (filters.rating) params.set("rating", String(filters.rating));
  if (filters.verified) params.set("verified", filters.verified);
  if (filters.followUp) params.set("followUp", filters.followUp);
  if (filters.q?.trim()) params.set("q", filters.q.trim());
  if (filters.page && filters.page > 1) params.set("page", String(filters.page));
  const query = params.toString();
  return `/admin/reviews${query ? `?${query}` : ""}`;
}

function comparableTitle(value: string | null | undefined) {
  return value?.trim() ?? "";
}

export function getProductReviewEditChanges(
  review: { rating: number; title: string | null; content: string },
  edit: { rating: number; title: string | null; content: string }
) {
  return {
    ratingChanged: review.rating !== edit.rating,
    titleChanged: comparableTitle(review.title) !== comparableTitle(edit.title),
    contentChanged: review.content !== edit.content
  };
}
