import {
  contactMessageCategories,
  contactMessagePriorities,
  contactMessageStatuses
} from "@/lib/contact";

export const guestInquiryRanges = ["all", "today", "7d", "30d"] as const;
export const guestInquiryAttentionValues = ["all", "unread_reply", "important"] as const;
export const guestInquirySortValues = ["newest", "oldest", "recently_updated"] as const;
export const guestInquiryPageSizes = [20, 50] as const;

export type GuestInquiryFilters = {
  q: string;
  status: "all" | (typeof contactMessageStatuses)[number];
  category: "all" | (typeof contactMessageCategories)[number];
  priority: "all" | (typeof contactMessagePriorities)[number];
  range: (typeof guestInquiryRanges)[number];
  attention: (typeof guestInquiryAttentionValues)[number];
  sort: (typeof guestInquirySortValues)[number];
  page: number;
  pageSize: (typeof guestInquiryPageSizes)[number];
};

type SearchValue = string | string[] | undefined;

function first(value: SearchValue) {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function oneOf<T extends readonly string[]>(value: string, values: T, fallback: T[number]) {
  return values.includes(value as T[number]) ? (value as T[number]) : fallback;
}

export function parseGuestInquiryFilters(
  input: Partial<Record<keyof GuestInquiryFilters, SearchValue>>
): GuestInquiryFilters {
  const status = first(input.status);
  const category = first(input.category);
  const priority = first(input.priority);
  const parsedPage = Number.parseInt(first(input.page), 10);
  const parsedPageSize = Number.parseInt(first(input.pageSize), 10);

  return {
    q: first(input.q).trim().slice(0, 100),
    status: contactMessageStatuses.includes(status as (typeof contactMessageStatuses)[number])
      ? (status as (typeof contactMessageStatuses)[number])
      : "all",
    category: contactMessageCategories.includes(category as (typeof contactMessageCategories)[number])
      ? (category as (typeof contactMessageCategories)[number])
      : "all",
    priority: contactMessagePriorities.includes(priority as (typeof contactMessagePriorities)[number])
      ? (priority as (typeof contactMessagePriorities)[number])
      : "all",
    range: oneOf(first(input.range), guestInquiryRanges, "all"),
    attention: oneOf(first(input.attention), guestInquiryAttentionValues, "all"),
    sort: oneOf(first(input.sort), guestInquirySortValues, "newest"),
    page: Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1,
    pageSize: guestInquiryPageSizes.includes(parsedPageSize as 20 | 50)
      ? (parsedPageSize as 20 | 50)
      : 20
  };
}

function filterParams(filters: GuestInquiryFilters) {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.status !== "all") params.set("status", filters.status);
  if (filters.category !== "all") params.set("category", filters.category);
  if (filters.priority !== "all") params.set("priority", filters.priority);
  if (filters.range !== "all") params.set("range", filters.range);
  if (filters.attention !== "all") params.set("attention", filters.attention);
  if (filters.sort !== "newest") params.set("sort", filters.sort);
  if (filters.page !== 1) params.set("page", String(filters.page));
  if (filters.pageSize !== 20) params.set("pageSize", String(filters.pageSize));
  return params;
}

export function buildGuestInquiryHref(filters: GuestInquiryFilters) {
  const query = filterParams(filters).toString();
  return `/admin/contact/messages${query ? `?${query}` : ""}`;
}

export function buildGuestInquiryResultsHref(filters: GuestInquiryFilters) {
  return `${buildGuestInquiryHref(filters)}#contact-results`;
}

export function buildGuestInquiryReturnTo(filters: GuestInquiryFilters) {
  return buildGuestInquiryResultsHref(filters);
}

export function buildGuestInquiryDetailHref(id: string, returnTo: string) {
  return `/admin/contact/messages/${encodeURIComponent(id)}?returnTo=${encodeURIComponent(
    safeGuestInquiryReturnTo(returnTo)
  )}`;
}

export function safeGuestInquiryReturnTo(value: unknown) {
  const candidate = typeof value === "string" ? value.trim() : "";
  if (!candidate || !candidate.startsWith("/") || candidate.startsWith("//")) {
    return "/admin/contact/messages";
  }

  try {
    const url = new URL(candidate, "https://admin.local");
    if (url.origin !== "https://admin.local" || url.pathname !== "/admin/contact/messages") {
      return "/admin/contact/messages";
    }
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/admin/contact/messages";
  }
}

export function countActiveGuestInquiryAdvancedFilters(filters: GuestInquiryFilters) {
  return [
    Boolean(filters.q),
    filters.status !== "all",
    filters.category !== "all",
    filters.priority !== "all",
    filters.range !== "all",
    filters.attention !== "all",
    filters.sort !== "newest",
    filters.pageSize !== 20
  ].filter(Boolean).length;
}

export function hasActiveGuestInquiryAdvancedFilters(filters: GuestInquiryFilters) {
  return countActiveGuestInquiryAdvancedFilters(filters) > 0;
}

export function toggleGuestInquiryStatus(
  filters: GuestInquiryFilters,
  status: GuestInquiryFilters["status"]
) {
  return {
    ...filters,
    status: filters.status === status ? "all" as const : status,
    attention: "all" as const,
    range: "all" as const,
    priority: "all" as const,
    page: 1
  };
}

export function toggleGuestInquiryAttention(
  filters: GuestInquiryFilters,
  attention: Exclude<GuestInquiryFilters["attention"], "all">
) {
  return {
    ...filters,
    attention: filters.attention === attention ? "all" as const : attention,
    status: "all" as const,
    priority: "all" as const,
    range: "all" as const,
    page: 1
  };
}

export function toggleGuestInquiryRange(
  filters: GuestInquiryFilters,
  range: Exclude<GuestInquiryFilters["range"], "all">
) {
  return {
    ...filters,
    range: filters.range === range ? "all" as const : range,
    status: "all" as const,
    priority: "all" as const,
    attention: "all" as const,
    page: 1
  };
}

export function clearGuestInquiryQuickFilters(filters: GuestInquiryFilters) {
  return {
    ...filters,
    q: "",
    status: "all" as const,
    category: "all" as const,
    priority: "all" as const,
    range: "all" as const,
    attention: "all" as const,
    sort: "newest" as const,
    page: 1
  };
}

export function guestInquiryActiveFilterSummary(filters: GuestInquiryFilters) {
  const summary: string[] = [];
  if (filters.q) summary.push(`搜索“${filters.q}”`);
  if (filters.status !== "all") summary.push(`状态：${filters.status}`);
  if (filters.category !== "all") summary.push(`分类：${filters.category}`);
  if (filters.priority !== "all") summary.push(`优先级：${filters.priority}`);
  if (filters.range !== "all") summary.push(`时间：${filters.range}`);
  if (filters.attention === "unread_reply") summary.push("有新回复");
  if (filters.attention === "important") summary.push("高/紧急优先级");
  if (filters.sort !== "newest") summary.push(filters.sort === "oldest" ? "最早提交" : "最近更新");
  return summary;
}

export function guestInquiryPageWindow(page: number, pageCount: number) {
  const start = Math.max(1, Math.min(page - 2, Math.max(1, pageCount - 4)));
  const end = Math.min(pageCount, start + 4);
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}
