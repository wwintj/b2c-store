import type { Locale } from "@/i18n/routing";
import { isProductLocaleIndexable } from "@/lib/product-localized-seo";

export const adminProductListSorts = [
  "featured",
  "updated_desc",
  "created_desc",
  "created_asc",
  "title_asc",
  "price_asc",
  "price_desc",
  "stock_asc"
] as const;

export type AdminProductListSort = (typeof adminProductListSorts)[number];

export type AdminProductListTranslation = {
  locale: string;
  name?: string | null;
  slug?: string | null;
  shortDescription?: string | null;
  description?: string | null;
  seoTitle?: string | null;
  metaDescription?: string | null;
};

export type AdminProductLanguageSummary = {
  completed: number;
  total: number;
};

export type AdminProductAdvancedFilterValues = {
  type?: string | null;
  stock?: string | null;
  readiness?: string | null;
  issue?: string | null;
};

export type AdminProductInventorySummary = {
  label: string;
  tone: "muted" | "success" | "warning" | "danger";
};

export type AdminProductListSortable = {
  id: string;
  displayTitle: string;
  basePriceCents: bigint;
  stockQuantity: number;
  trackInventory: boolean;
  isPinned: boolean;
  pinnedSort: number | null;
  pinnedAt: Date | null;
  updatedAt: Date;
  createdAt: Date;
};

export type AdminProductListGroup<T> = {
  key: "pinned" | "other" | "all";
  label?: string;
  items: T[];
};

export type AdminProductListItem = AdminProductListSortable & {
  editHref: string;
  checklistHref: string;
  viewHref?: string;
  localizedSlug: string;
  imageUrl?: string;
  imageAlt: string;
  productTypeLabel: string;
  categoryLabel: string;
  categoryInactive: boolean;
  priceLabel: string;
  inventory: AdminProductInventorySummary;
  status: string;
  readiness: {
    label: string;
    overallStatus: "ready" | "needs_attention" | "not_ready";
    blockers: number;
    warnings: number;
  };
  language: AdminProductLanguageSummary;
  seoScore: number;
  pinnedIndex: number;
  pinnedCount: number;
};

function hasText(value: unknown) {
  return typeof value === "string" && value.trim().length > 0;
}

function compareDateDesc(left: Date | null, right: Date | null) {
  return (right?.getTime() ?? 0) - (left?.getTime() ?? 0);
}

function compareBigInt(left: bigint, right: bigint) {
  return left < right ? -1 : left > right ? 1 : 0;
}

function compareFeatured(left: AdminProductListSortable, right: AdminProductListSortable) {
  if (left.isPinned !== right.isPinned) return left.isPinned ? -1 : 1;

  if (left.isPinned && right.isPinned) {
    const leftHasSort = left.pinnedSort !== null;
    const rightHasSort = right.pinnedSort !== null;
    if (leftHasSort !== rightHasSort) return leftHasSort ? -1 : 1;
    if (left.pinnedSort !== right.pinnedSort) {
      return (left.pinnedSort ?? 0) - (right.pinnedSort ?? 0);
    }

    const pinnedAt = compareDateDesc(left.pinnedAt, right.pinnedAt);
    if (pinnedAt !== 0) return pinnedAt;
  }

  const updatedAt = compareDateDesc(left.updatedAt, right.updatedAt);
  if (updatedAt !== 0) return updatedAt;
  const createdAt = compareDateDesc(left.createdAt, right.createdAt);
  return createdAt !== 0 ? createdAt : left.id.localeCompare(right.id);
}

export function normalizeAdminProductListSort(value?: string | null): AdminProductListSort {
  return adminProductListSorts.includes(value as AdminProductListSort)
    ? (value as AdminProductListSort)
    : "featured";
}

export function resolveAdminLocalizedTranslation<T extends AdminProductListTranslation>(
  translations: T[],
  defaultLocale: Locale
) {
  return (
    translations.find((item) => item.locale === defaultLocale && hasText(item.name)) ??
    translations.find((item) => item.locale === "en" && hasText(item.name)) ??
    translations.find((item) => hasText(item.name))
  );
}

export function resolveAdminLocalizedTitle(
  translations: AdminProductListTranslation[],
  defaultLocale: Locale,
  fallback: string
) {
  return resolveAdminLocalizedTranslation(translations, defaultLocale)?.name?.trim() || fallback;
}

export function resolveAdminLocalizedSlug(
  translations: AdminProductListTranslation[],
  defaultLocale: Locale,
  fallback: string
) {
  const preferred = translations.find((item) => item.locale === defaultLocale && hasText(item.slug));
  const english = translations.find((item) => item.locale === "en" && hasText(item.slug));
  const first = translations.find((item) => hasText(item.slug));
  return preferred?.slug?.trim() || english?.slug?.trim() || first?.slug?.trim() || fallback;
}

export function buildAdminProductLanguageSummary(
  translations: AdminProductListTranslation[],
  enabledLocales: Locale[]
): AdminProductLanguageSummary {
  const locales = Array.from(new Set(enabledLocales));
  const completed = locales.filter((locale) => {
    const translation = translations.find((item) => item.locale === locale);
    return isProductLocaleIndexable(translation ? {
      locale,
      name: translation.name ?? "",
      slug: translation.slug ?? "",
      shortDescription: translation.shortDescription,
      description: translation.description,
      seoTitle: translation.seoTitle,
      metaDescription: translation.metaDescription
    } : null);
  }).length;

  return { completed, total: locales.length };
}

export function buildAdminProductInventorySummary(product: {
  type: string;
  stockQuantity: number;
  trackInventory: boolean;
  allowBackorder: boolean;
  lowStockThreshold: number;
}): AdminProductInventorySummary {
  if (!product.trackInventory) {
    return {
      label: product.type === "SERVICE" ? "服务产品" : "无需库存",
      tone: "muted"
    };
  }

  if (product.stockQuantity <= 0) {
    return {
      label: product.allowBackorder ? "缺货 · 允许继续下单" : `缺货 · ${product.stockQuantity}`,
      tone: product.allowBackorder ? "warning" : "danger"
    };
  }

  if (product.stockQuantity <= product.lowStockThreshold) {
    return { label: `低库存 · ${product.stockQuantity}`, tone: "warning" };
  }

  return { label: `有库存 · ${product.stockQuantity}`, tone: "success" };
}

export function sortAdminProductList<T extends AdminProductListSortable>(items: T[], sort: AdminProductListSort) {
  return [...items].sort((left, right) => {
    if (sort === "featured") return compareFeatured(left, right);
    if (sort === "updated_desc") return compareDateDesc(left.updatedAt, right.updatedAt) || compareDateDesc(left.createdAt, right.createdAt);
    if (sort === "created_desc") return compareDateDesc(left.createdAt, right.createdAt);
    if (sort === "created_asc") return -compareDateDesc(left.createdAt, right.createdAt);
    if (sort === "title_asc") {
      return left.displayTitle.localeCompare(right.displayTitle, undefined, { sensitivity: "base", numeric: true });
    }
    if (sort === "price_asc") return compareBigInt(left.basePriceCents, right.basePriceCents);
    if (sort === "price_desc") return -compareBigInt(left.basePriceCents, right.basePriceCents);

    if (left.trackInventory !== right.trackInventory) return left.trackInventory ? -1 : 1;
    if (left.trackInventory && right.trackInventory && left.stockQuantity !== right.stockQuantity) {
      return left.stockQuantity - right.stockQuantity;
    }
    return compareDateDesc(left.updatedAt, right.updatedAt) || left.id.localeCompare(right.id);
  });
}

export function groupAdminProductList<T extends AdminProductListSortable>(
  items: T[],
  sort: AdminProductListSort
): AdminProductListGroup<T>[] {
  const sorted = sortAdminProductList(items, sort);
  if (sort !== "featured") return [{ key: "all", items: sorted }];

  const pinned = sorted.filter((item) => item.isPinned);
  const other = sorted.filter((item) => !item.isPinned);
  const groups: AdminProductListGroup<T>[] = [];
  if (pinned.length) groups.push({ key: "pinned", label: `置顶产品（${pinned.length}）`, items: pinned });
  if (other.length) groups.push({ key: "other", label: `其他产品（${other.length}）`, items: other });
  return groups;
}

export function adminProductsHref(values: Record<string, string | undefined | null>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value) params.set(key, value);
  }
  const query = params.toString();
  return `/admin/products${query ? `?${query}` : ""}`;
}

export function adminProductAdvancedFilterCount(values: AdminProductAdvancedFilterValues) {
  return [values.type, values.stock, values.readiness, values.issue]
    .filter((value) => Boolean(value?.trim())).length;
}

export function shouldOpenAdminProductAdvancedFilters(values: AdminProductAdvancedFilterValues) {
  return adminProductAdvancedFilterCount(values) > 0;
}

export function clearAdminProductAdvancedFiltersHref(values: Record<string, string | undefined | null>) {
  return adminProductsHref({
    q: values.q,
    status: values.status,
    category: values.category,
    sort: values.sort
  });
}

export function safeAdminProductsReturnTo(value: FormDataEntryValue | string | null | undefined) {
  const raw = String(value ?? "").trim();
  if (!raw.startsWith("/admin/products") || raw.startsWith("//")) return "/admin/products";

  try {
    const url = new URL(raw, "https://admin.local");
    if (url.origin !== "https://admin.local" || url.pathname !== "/admin/products") {
      return "/admin/products";
    }
    url.searchParams.delete("error");
    url.searchParams.delete("saved");
    const query = url.searchParams.toString();
    return `${url.pathname}${query ? `?${query}` : ""}`;
  } catch {
    return "/admin/products";
  }
}

export function withAdminProductsFeedback(
  returnTo: string,
  key: "error" | "saved",
  value: string
) {
  const safeReturnTo = safeAdminProductsReturnTo(returnTo);
  const url = new URL(safeReturnTo, "https://admin.local");
  url.searchParams.delete(key === "error" ? "saved" : "error");
  url.searchParams.set(key, value);
  return `${url.pathname}?${url.searchParams.toString()}`;
}
