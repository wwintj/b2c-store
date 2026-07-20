import type { Locale } from "@/i18n/routing";
import {
  resolveAdminLocalizedSlug,
  resolveAdminLocalizedTitle,
  type AdminProductListTranslation
} from "@/lib/admin/admin-product-list";

export const deletedProductStatuses = ["ACTIVE", "DRAFT", "ARCHIVED"] as const;
export const deletedProductTypes = ["PHYSICAL", "DIGITAL", "SERVICE"] as const;
export const deletedProductSorts = ["deleted_desc", "deleted_asc", "title_asc"] as const;

export type DeletedProductStatus = (typeof deletedProductStatuses)[number];
export type DeletedProductType = (typeof deletedProductTypes)[number];
export type DeletedProductSort = (typeof deletedProductSorts)[number];
export type DeletedProductFilters = {
  q: string;
  status?: DeletedProductStatus;
  type?: DeletedProductType;
  sort: DeletedProductSort;
  page: number;
};

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function normalizeDeletedProductSort(value: string | undefined): DeletedProductSort {
  return deletedProductSorts.includes(value as DeletedProductSort)
    ? value as DeletedProductSort
    : "deleted_desc";
}

export function parseDeletedProductFilters(
  query: Record<string, string | string[] | undefined>
): DeletedProductFilters {
  const status = first(query.status);
  const type = first(query.type);
  const page = Number(first(query.page));
  return {
    q: (first(query.q) ?? "").trim().slice(0, 100),
    status: deletedProductStatuses.includes(status as DeletedProductStatus)
      ? status as DeletedProductStatus
      : undefined,
    type: deletedProductTypes.includes(type as DeletedProductType)
      ? type as DeletedProductType
      : undefined,
    sort: normalizeDeletedProductSort(first(query.sort)),
    page: Number.isInteger(page) && page > 0 ? page : 1
  };
}

export function buildDeletedProductsHref(filters: Partial<DeletedProductFilters>) {
  const params = new URLSearchParams();
  if (filters.q?.trim()) params.set("q", filters.q.trim().slice(0, 100));
  if (filters.status) params.set("status", filters.status);
  if (filters.type) params.set("type", filters.type);
  if (filters.sort && filters.sort !== "deleted_desc") params.set("sort", filters.sort);
  if (filters.page && filters.page > 1) params.set("page", String(filters.page));
  const query = params.toString();
  return `/admin/products/deleted${query ? `?${query}` : ""}`;
}

export function safeDeletedProductsReturnTo(value: FormDataEntryValue | string | null | undefined) {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return "/admin/products/deleted";
  try {
    const url = new URL(raw, "https://admin.local");
    if (url.origin !== "https://admin.local" || url.pathname !== "/admin/products/deleted") {
      return "/admin/products/deleted";
    }
    return buildDeletedProductsHref(parseDeletedProductFilters(Object.fromEntries(url.searchParams.entries())));
  } catch {
    return "/admin/products/deleted";
  }
}

export function withDeletedProductsFeedback(returnTo: string, key: "saved" | "error", value: string) {
  const url = new URL(safeDeletedProductsReturnTo(returnTo), "https://admin.local");
  url.searchParams.set(key, value);
  return `${url.pathname}${url.search}`;
}

export function deletedProductStatusLabel(status: string) {
  if (status === "ACTIVE") return "已上架";
  if (status === "DRAFT") return "草稿";
  if (status === "ARCHIVED") return "已封存";
  return "未知状态";
}

export function deletedProductStatusBadgeClass(status: string) {
  if (status === "ACTIVE") return "border-emerald-200 bg-emerald-50 text-emerald-800";
  if (status === "DRAFT") return "border-slate-200 bg-slate-100 text-slate-700";
  return "border-amber-200 bg-amber-50 text-amber-800";
}

export function deletedProductTypeLabel(type: string) {
  if (type === "PHYSICAL") return "实体商品";
  if (type === "DIGITAL") return "数字商品";
  if (type === "SERVICE") return "服务商品";
  return "未知类型";
}

export function resolveDeletedProductIdentity(
  translations: AdminProductListTranslation[],
  defaultLocale: Locale,
  fallbackSlug: string
) {
  return {
    name: resolveAdminLocalizedTitle(translations, defaultLocale, fallbackSlug),
    slug: resolveAdminLocalizedSlug(translations, defaultLocale, fallbackSlug)
  };
}
