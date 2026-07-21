import {
  addZonedCalendarDays,
  normalizeSiteTimeZone,
  zonedDateTimeToUtc,
  type ZonedCalendarDate
} from "@/lib/site-time-zone";

export const adminOrderStatuses = ["pending", "confirmed", "shipped", "completed", "cancelled"] as const;
export const adminOrderPaymentStatuses = ["unpaid", "paid", "refunded"] as const;
export const adminOrderPaymentProviders = ["stripe", "paypal", "alipay", "wechat_pay"] as const;
export const adminOrderPaymentReviews = ["not_applicable", "none", "submitted", "approved", "rejected"] as const;
export const adminOrderSorts = ["newest", "oldest", "recently_updated"] as const;

export type AdminOrderStatusFilter = "all" | (typeof adminOrderStatuses)[number];
export type AdminOrderPaymentStatusFilter = "all" | (typeof adminOrderPaymentStatuses)[number];
export type AdminOrderPaymentProviderFilter = "all" | (typeof adminOrderPaymentProviders)[number];
export type AdminOrderPaymentReviewFilter = "all" | (typeof adminOrderPaymentReviews)[number];
export type AdminOrderDeletedFilter = "active" | "deleted";
export type AdminOrderSort = (typeof adminOrderSorts)[number];

export type AdminOrderFilters = {
  q: string;
  status: AdminOrderStatusFilter;
  paymentStatus: AdminOrderPaymentStatusFilter;
  paymentProvider: AdminOrderPaymentProviderFilter;
  paymentReview: AdminOrderPaymentReviewFilter;
  dateFrom: string;
  dateTo: string;
  deleted: AdminOrderDeletedFilter;
  sort: AdminOrderSort;
  page: number;
  pageSize: 20 | 50;
};

export type ManualQrPaymentLike = {
  paymentProvider: string | null;
  paymentReference: string | null;
  paymentReviewStatus?: string | null;
};

const defaults: AdminOrderFilters = {
  q: "",
  status: "all",
  paymentStatus: "all",
  paymentProvider: "all",
  paymentReview: "all",
  dateFrom: "",
  dateTo: "",
  deleted: "active",
  sort: "newest",
  page: 1,
  pageSize: 20
};

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function positiveInteger(value: string | undefined, fallback: number) {
  if (!value || !/^\d+$/.test(value)) return fallback;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function calendarDate(value: string | undefined): ZonedCalendarDate | null {
  const match = value?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const candidate = new Date(Date.UTC(year, month - 1, day));
  if (
    candidate.getUTCFullYear() !== year ||
    candidate.getUTCMonth() + 1 !== month ||
    candidate.getUTCDate() !== day
  ) return null;
  return { year, month, day };
}

export function parseAdminOrderFilters(input: Record<string, string | string[] | undefined>): AdminOrderFilters {
  const status = first(input.status);
  const paymentStatus = first(input.paymentStatus);
  const paymentProvider = first(input.paymentProvider);
  const paymentReview = first(input.paymentReview);
  const deleted = first(input.deleted);
  const sort = first(input.sort);
  const pageSize = positiveInteger(first(input.pageSize), defaults.pageSize);
  const rawDateFrom = first(input.dateFrom);
  const rawDateTo = first(input.dateTo);

  return {
    q: (first(input.q) ?? "").trim().slice(0, 100),
    status: status === "all" || adminOrderStatuses.includes(status as (typeof adminOrderStatuses)[number])
      ? status as AdminOrderStatusFilter
      : defaults.status,
    paymentStatus: paymentStatus === "all" || adminOrderPaymentStatuses.includes(paymentStatus as (typeof adminOrderPaymentStatuses)[number])
      ? paymentStatus as AdminOrderPaymentStatusFilter
      : defaults.paymentStatus,
    paymentProvider: paymentProvider === "all" || adminOrderPaymentProviders.includes(paymentProvider as (typeof adminOrderPaymentProviders)[number])
      ? paymentProvider as AdminOrderPaymentProviderFilter
      : defaults.paymentProvider,
    paymentReview: paymentReview === "all" || adminOrderPaymentReviews.includes(paymentReview as (typeof adminOrderPaymentReviews)[number])
      ? paymentReview as AdminOrderPaymentReviewFilter
      : defaults.paymentReview,
    dateFrom: calendarDate(rawDateFrom) ? rawDateFrom! : "",
    dateTo: calendarDate(rawDateTo) ? rawDateTo! : "",
    deleted: deleted === "deleted" ? "deleted" : "active",
    sort: adminOrderSorts.includes(sort as AdminOrderSort) ? sort as AdminOrderSort : defaults.sort,
    page: positiveInteger(first(input.page), defaults.page),
    pageSize: pageSize === 50 ? 50 : 20
  };
}

export function buildAdminOrdersHref(values: Partial<AdminOrderFilters>) {
  const filters = { ...defaults, ...values };
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.status !== defaults.status) params.set("status", filters.status);
  if (filters.paymentStatus !== defaults.paymentStatus) params.set("paymentStatus", filters.paymentStatus);
  if (filters.paymentProvider !== defaults.paymentProvider) params.set("paymentProvider", filters.paymentProvider);
  if (filters.paymentReview !== defaults.paymentReview) params.set("paymentReview", filters.paymentReview);
  if (filters.dateFrom) params.set("dateFrom", filters.dateFrom);
  if (filters.dateTo) params.set("dateTo", filters.dateTo);
  if (filters.deleted !== defaults.deleted) params.set("deleted", filters.deleted);
  if (filters.sort !== defaults.sort) params.set("sort", filters.sort);
  if (filters.page > 1) params.set("page", String(filters.page));
  if (filters.pageSize !== defaults.pageSize) params.set("pageSize", String(filters.pageSize));
  const query = params.toString();
  return `/admin/orders${query ? `?${query}` : ""}`;
}

export function buildAdminOrdersResultsHref(values: Partial<AdminOrderFilters>) {
  return `${buildAdminOrdersHref(values)}#orders-results`;
}

export function buildAdminOrdersReturnTo(values: Partial<AdminOrderFilters>) {
  return buildAdminOrdersResultsHref(values);
}

export function safeAdminOrdersReturnTo(value: FormDataEntryValue | string | null | undefined) {
  const candidate = String(value ?? "").trim();
  if (
    candidate !== "/admin/orders" &&
    !candidate.startsWith("/admin/orders?") &&
    !candidate.startsWith("/admin/orders#")
  ) return "/admin/orders";
  if (candidate.startsWith("//")) return "/admin/orders";

  try {
    const url = new URL(candidate, "https://admin.local");
    if (url.origin !== "https://admin.local" || url.pathname !== "/admin/orders") return "/admin/orders";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/admin/orders";
  }
}

export function buildAdminOrderDetailHref(id: string, returnTo: string, feedback?: { key: "saved" | "error"; value: string }) {
  const params = new URLSearchParams({ returnTo: safeAdminOrdersReturnTo(returnTo) });
  if (feedback) params.set(feedback.key, feedback.value);
  return `/admin/orders/${encodeURIComponent(id)}?${params.toString()}`;
}

export function withAdminOrdersFeedback(returnTo: string, key: "error" | "trashedSuccess" | "restoredSuccess", value: string) {
  const url = new URL(safeAdminOrdersReturnTo(returnTo), "https://admin.local");
  url.searchParams.delete("error");
  url.searchParams.delete("trashedSuccess");
  url.searchParams.delete("restoredSuccess");
  url.searchParams.set(key, value);
  return `${url.pathname}?${url.searchParams.toString()}${url.hash}`;
}

export function toggleAdminOrderStatus(filters: AdminOrderFilters, status: AdminOrderStatusFilter) {
  return {
    ...filters,
    deleted: "active" as const,
    status: filters.deleted === "active" && filters.status === status && status !== "all" ? "all" as const : status,
    page: 1
  };
}

export function toggleAdminOrderPaymentStatus(filters: AdminOrderFilters, paymentStatus: AdminOrderPaymentStatusFilter) {
  return { ...filters, deleted: "active" as const, paymentStatus: filters.paymentStatus === paymentStatus ? "all" as const : paymentStatus, page: 1 };
}

export function toggleAdminOrderPaymentReview(filters: AdminOrderFilters, paymentReview: AdminOrderPaymentReviewFilter) {
  return { ...filters, deleted: "active" as const, paymentReview: filters.paymentReview === paymentReview ? "all" as const : paymentReview, page: 1 };
}

export function isManualQrPaymentOrder(order: ManualQrPaymentLike) {
  return order.paymentReference === "manual_qr" && (order.paymentProvider === "alipay" || order.paymentProvider === "wechat_pay");
}

export function paymentProviderLabel(provider: string | null) {
  if (provider === "stripe") return "Stripe";
  if (provider === "paypal") return "PayPal";
  if (provider === "alipay") return "支付宝";
  if (provider === "wechat_pay") return "微信支付";
  return provider || "-";
}

export function paymentReviewStatusLabel(order: ManualQrPaymentLike) {
  if (!isManualQrPaymentOrder(order)) return "不适用";
  if (order.paymentReviewStatus === "submitted") return "待审核";
  if (order.paymentReviewStatus === "approved") return "已通过";
  if (order.paymentReviewStatus === "rejected") return "已拒绝";
  return "未提交";
}

export function paymentReviewStatusClass(order: ManualQrPaymentLike) {
  if (!isManualQrPaymentOrder(order)) return "bg-muted text-muted-foreground";
  if (order.paymentReviewStatus === "submitted") return "bg-amber-50 text-amber-700";
  if (order.paymentReviewStatus === "approved") return "bg-green-50 text-green-700";
  if (order.paymentReviewStatus === "rejected") return "bg-red-50 text-red-700";
  return "bg-muted text-muted-foreground";
}

export function orderStatusClass(status: string) {
  if (status === "pending") return "bg-amber-50 text-amber-700";
  if (status === "confirmed") return "bg-blue-50 text-blue-700";
  if (status === "shipped") return "bg-purple-50 text-purple-700";
  if (status === "completed") return "bg-green-50 text-green-700";
  if (status === "cancelled") return "bg-red-50 text-red-700";
  return "bg-muted text-muted-foreground";
}

export function paymentStatusClass(status: string) {
  if (status === "paid") return "bg-green-50 text-green-700";
  if (status === "unpaid") return "bg-amber-50 text-amber-700";
  if (status === "refunded") return "bg-purple-50 text-purple-700";
  return "bg-muted text-muted-foreground";
}

export function countActiveOrderAdvancedFilters(filters: AdminOrderFilters) {
  return [
    Boolean(filters.q),
    filters.paymentStatus !== "all",
    filters.paymentProvider !== "all",
    filters.paymentReview !== "all",
    Boolean(filters.dateFrom),
    Boolean(filters.dateTo),
    filters.sort !== "newest",
    filters.pageSize !== 20
  ].filter(Boolean).length;
}

export function hasActiveOrderAdvancedFilters(filters: AdminOrderFilters) {
  return countActiveOrderAdvancedFilters(filters) > 0;
}

export function adminOrderCreatedAtRange(filters: Pick<AdminOrderFilters, "dateFrom" | "dateTo">, timeZone: string) {
  const from = calendarDate(filters.dateFrom);
  const to = calendarDate(filters.dateTo);
  if (from && to) {
    const fromNumber = Date.UTC(from.year, from.month - 1, from.day);
    const toNumber = Date.UTC(to.year, to.month - 1, to.day);
    if (fromNumber > toNumber) return undefined;
  }
  const normalizedTimeZone = normalizeSiteTimeZone(timeZone);
  return {
    ...(from ? { gte: zonedDateTimeToUtc(from, normalizedTimeZone) } : {}),
    ...(to ? { lt: zonedDateTimeToUtc(addZonedCalendarDays(to, 1), normalizedTimeZone) } : {})
  };
}
