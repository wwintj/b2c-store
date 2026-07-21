import {
  contactMessageCategories,
  contactMessagePriorities,
  contactMessageStatuses
} from "@/lib/contact";

export const customerTicketAttentionValues = ["all", "unread_reply", "important"] as const;
export const customerTicketSortValues = ["recently_updated", "newest", "oldest"] as const;
export const customerTicketPageSizes = [20, 50] as const;

export type CustomerTicketFilters = {
  q: string;
  status: "all" | (typeof contactMessageStatuses)[number];
  category: "all" | (typeof contactMessageCategories)[number];
  priority: "all" | (typeof contactMessagePriorities)[number];
  attention: (typeof customerTicketAttentionValues)[number];
  sort: (typeof customerTicketSortValues)[number];
  page: number;
  pageSize: (typeof customerTicketPageSizes)[number];
};

type SearchValue = string | string[] | undefined;

function first(value: SearchValue) {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function oneOf<T extends readonly string[]>(value: string, values: T, fallback: T[number]) {
  return values.includes(value as T[number]) ? (value as T[number]) : fallback;
}

export function parseCustomerTicketFilters(
  input: Partial<Record<keyof CustomerTicketFilters, SearchValue>>
): CustomerTicketFilters {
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
    attention: oneOf(first(input.attention), customerTicketAttentionValues, "all"),
    sort: oneOf(first(input.sort), customerTicketSortValues, "recently_updated"),
    page: Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1,
    pageSize: customerTicketPageSizes.includes(parsedPageSize as 20 | 50)
      ? (parsedPageSize as 20 | 50)
      : 20
  };
}

function filterParams(filters: CustomerTicketFilters) {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.status !== "all") params.set("status", filters.status);
  if (filters.category !== "all") params.set("category", filters.category);
  if (filters.priority !== "all") params.set("priority", filters.priority);
  if (filters.attention !== "all") params.set("attention", filters.attention);
  if (filters.sort !== "recently_updated") params.set("sort", filters.sort);
  if (filters.page !== 1) params.set("page", String(filters.page));
  if (filters.pageSize !== 20) params.set("pageSize", String(filters.pageSize));
  return params;
}

export function buildCustomerTicketHref(filters: CustomerTicketFilters) {
  const query = filterParams(filters).toString();
  return `/admin/customers/tickets${query ? `?${query}` : ""}`;
}

export function buildCustomerTicketResultsHref(filters: CustomerTicketFilters) {
  return `${buildCustomerTicketHref(filters)}#customer-ticket-results`;
}

export function buildCustomerTicketReturnTo(filters: CustomerTicketFilters) {
  return buildCustomerTicketResultsHref(filters);
}

export function buildCustomerTicketDetailHref(id: string, returnTo: string) {
  return `/admin/customers/tickets/${encodeURIComponent(id)}?returnTo=${encodeURIComponent(
    safeCustomerTicketReturnTo(returnTo)
  )}`;
}

export function safeCustomerTicketReturnTo(value: unknown) {
  const candidate = typeof value === "string" ? value.trim() : "";
  if (!candidate || !candidate.startsWith("/") || candidate.startsWith("//")) {
    return "/admin/customers/tickets";
  }

  try {
    const url = new URL(candidate, "https://admin.local");
    if (url.origin !== "https://admin.local" || url.pathname !== "/admin/customers/tickets") {
      return "/admin/customers/tickets";
    }
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/admin/customers/tickets";
  }
}

export function countActiveCustomerTicketFilters(filters: CustomerTicketFilters) {
  return [
    Boolean(filters.q),
    filters.status !== "all",
    filters.category !== "all",
    filters.priority !== "all",
    filters.attention !== "all",
    filters.sort !== "recently_updated",
    filters.pageSize !== 20
  ].filter(Boolean).length;
}

export function toggleCustomerTicketStatus(
  filters: CustomerTicketFilters,
  status: CustomerTicketFilters["status"]
) {
  return {
    ...filters,
    status: filters.status === status ? "all" as const : status,
    attention: "all" as const,
    page: 1
  };
}

export function toggleCustomerTicketAttention(
  filters: CustomerTicketFilters,
  attention: Exclude<CustomerTicketFilters["attention"], "all">
) {
  return {
    ...filters,
    attention: filters.attention === attention ? "all" as const : attention,
    status: "all" as const,
    page: 1
  };
}

export function clearCustomerTicketFilters(filters: CustomerTicketFilters) {
  return {
    ...filters,
    q: "",
    status: "all" as const,
    category: "all" as const,
    priority: "all" as const,
    attention: "all" as const,
    sort: "recently_updated" as const,
    page: 1,
    pageSize: 20 as const
  };
}

export function customerTicketPageWindow(page: number, pageCount: number) {
  const start = Math.max(1, Math.min(page - 2, Math.max(1, pageCount - 4)));
  const end = Math.min(pageCount, start + 4);
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}
