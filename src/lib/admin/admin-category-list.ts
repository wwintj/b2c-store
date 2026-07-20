import { getCategorySeoStatus } from "@/lib/category-seo";
import { routing, type Locale } from "@/i18n/routing";

export type AdminCategoryStatusFilter = "all" | "active" | "disabled";
export type AdminCategoryContentFilter = "all" | "complete" | "language-incomplete" | "seo-incomplete";
export type AdminCategorySort = "display" | "products-desc" | "updated-desc" | "name-asc";

export type AdminCategoryFilters = {
  q: string;
  status: AdminCategoryStatusFilter;
  content: AdminCategoryContentFilter;
  sort: AdminCategorySort;
};

export type AdminCategorySource = {
  id: string;
  slug: string;
  parentId: string | null;
  sortOrder: number;
  isActive: boolean;
  metadata: unknown;
  productsCount: number;
  createdAt: Date;
  updatedAt: Date;
  translations: Array<{ locale: string; name: string; description: string | null }>;
};

export type AdminCategoryListItem = {
  id: string;
  slug: string;
  parentId: string | null;
  parentLabel: string | null;
  sortOrder: number;
  isActive: boolean;
  name: string;
  description: string;
  productsCount: number;
  languageCompleted: number;
  languageTotal: number;
  descriptionCompleted: number;
  missingLanguageLabels: string[];
  languageComplete: boolean;
  seoStatus: "complete" | "partial" | "unset";
  contentComplete: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  createdAt: string;
  updatedAt: string;
  searchText: string;
};

export type CategoryOrderItem = {
  id: string;
  parentId: string | null;
  sortOrder: number;
  createdAt: Date;
};

const localeLabels: Record<Locale, string> = {
  zh: "中文",
  en: "English",
  es: "Español",
  fr: "Français",
  ru: "Русский",
  ar: "العربية"
};

const statusFilters = new Set<AdminCategoryStatusFilter>(["all", "active", "disabled"]);
const contentFilters = new Set<AdminCategoryContentFilter>(["all", "complete", "language-incomplete", "seo-incomplete"]);
const sortOptions = new Set<AdminCategorySort>(["display", "products-desc", "updated-desc", "name-asc"]);

function stableDisplayCompare(left: CategoryOrderItem, right: CategoryOrderItem) {
  return left.sortOrder - right.sortOrder || left.createdAt.getTime() - right.createdAt.getTime() || left.id.localeCompare(right.id);
}

function preferredTranslation(category: AdminCategorySource, defaultLocale: Locale) {
  return (
    category.translations.find((translation) => translation.locale === defaultLocale) ??
    category.translations.find((translation) => translation.locale === "zh") ??
    category.translations.find((translation) => translation.locale === "en") ??
    category.translations[0]
  );
}

export function normalizeAdminCategoryFilters(values: Record<string, string | undefined | null>): AdminCategoryFilters {
  const status = String(values.status ?? "all") as AdminCategoryStatusFilter;
  const content = String(values.content ?? "all") as AdminCategoryContentFilter;
  const sort = String(values.sort ?? "display") as AdminCategorySort;

  return {
    q: String(values.q ?? "").trim().slice(0, 100),
    status: statusFilters.has(status) ? status : "all",
    content: contentFilters.has(content) ? content : "all",
    sort: sortOptions.has(sort) ? sort : "display"
  };
}

export function adminCategoriesHref(values: Partial<Record<keyof AdminCategoryFilters, string | null | undefined>>) {
  const filters = normalizeAdminCategoryFilters(values);
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.status !== "all") params.set("status", filters.status);
  if (filters.content !== "all") params.set("content", filters.content);
  if (filters.sort !== "display") params.set("sort", filters.sort);
  const query = params.toString();
  return `/admin/categories${query ? `?${query}` : ""}`;
}

export function safeAdminCategoriesReturnTo(value: FormDataEntryValue | string | null | undefined) {
  const raw = String(value ?? "").trim();
  if (!raw.startsWith("/admin/categories") || raw.startsWith("//")) return "/admin/categories";

  try {
    const url = new URL(raw, "https://admin.local");
    if (url.origin !== "https://admin.local" || url.pathname !== "/admin/categories") {
      return "/admin/categories";
    }
    return adminCategoriesHref({
      q: url.searchParams.get("q"),
      status: url.searchParams.get("status"),
      content: url.searchParams.get("content"),
      sort: url.searchParams.get("sort")
    });
  } catch {
    return "/admin/categories";
  }
}

export function withAdminCategoriesFeedback(returnTo: string, key: "error" | "saved", value: string) {
  const url = new URL(safeAdminCategoriesReturnTo(returnTo), "https://admin.local");
  url.searchParams.set(key, value);
  return `${url.pathname}?${url.searchParams.toString()}`;
}

export function getAdminCategoryContentStatus(
  category: Pick<AdminCategorySource, "translations" | "metadata">,
  enabledLocales: Locale[]
) {
  const locales = enabledLocales.length ? enabledLocales : [...routing.locales];
  const byLocale = new Map(category.translations.map((translation) => [translation.locale, translation]));
  const missingLocales = locales.filter((locale) => !byLocale.get(locale)?.name.trim());
  const descriptionCompleted = locales.filter((locale) => byLocale.get(locale)?.description?.trim()).length;
  const seoStatus = getCategorySeoStatus(category.metadata);

  return {
    languageCompleted: locales.length - missingLocales.length,
    languageTotal: locales.length,
    descriptionCompleted,
    missingLanguageLabels: missingLocales.map((locale) => localeLabels[locale]),
    languageComplete: missingLocales.length === 0,
    seoStatus,
    contentComplete: missingLocales.length === 0 && seoStatus === "complete"
  };
}

export function normalizeCategoryOrder(items: CategoryOrderItem[]) {
  return [...items]
    .sort(stableDisplayCompare)
    .map((item, index) => ({ id: item.id, sortOrder: (index + 1) * 10 }));
}

export function getCategoryMovePlan(items: CategoryOrderItem[], categoryId: string, direction: "up" | "down") {
  const current = items.find((item) => item.id === categoryId);
  if (!current) return null;
  const siblings = items.filter((item) => item.parentId === current.parentId).sort(stableDisplayCompare);
  const currentIndex = siblings.findIndex((item) => item.id === categoryId);
  const targetIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;
  if (currentIndex < 0 || targetIndex < 0 || targetIndex >= siblings.length) return null;

  [siblings[currentIndex], siblings[targetIndex]] = [siblings[targetIndex], siblings[currentIndex]];
  return siblings.map((item, index) => ({ id: item.id, sortOrder: (index + 1) * 10 }));
}

export function buildAdminCategoryListItems(
  categories: AdminCategorySource[],
  defaultLocale: Locale,
  enabledLocales: Locale[]
): AdminCategoryListItem[] {
  const labels = new Map(
    categories.map((category) => [category.id, preferredTranslation(category, defaultLocale)?.name || category.slug])
  );
  const siblingPositions = new Map<string, { index: number; total: number }>();
  const groups = new Map<string, AdminCategorySource[]>();

  for (const category of categories) {
    const key = category.parentId ?? "__root__";
    groups.set(key, [...(groups.get(key) ?? []), category]);
  }
  for (const siblings of groups.values()) {
    siblings.sort(stableDisplayCompare).forEach((category, index) => {
      siblingPositions.set(category.id, { index, total: siblings.length });
    });
  }

  return categories.map((category) => {
    const translation = preferredTranslation(category, defaultLocale);
    const content = getAdminCategoryContentStatus(category, enabledLocales);
    const position = siblingPositions.get(category.id) ?? { index: 0, total: 1 };

    return {
      id: category.id,
      slug: category.slug,
      parentId: category.parentId,
      parentLabel: category.parentId ? labels.get(category.parentId) ?? "父分类" : null,
      sortOrder: category.sortOrder,
      isActive: category.isActive,
      name: translation?.name || category.slug,
      description: translation?.description?.trim() || "",
      productsCount: category.productsCount,
      ...content,
      canMoveUp: position.index > 0,
      canMoveDown: position.index < position.total - 1,
      createdAt: category.createdAt.toISOString(),
      updatedAt: category.updatedAt.toISOString(),
      searchText: [category.slug, ...category.translations.map((item) => item.name)].join(" ").toLocaleLowerCase()
    };
  });
}

export function filterAdminCategories(items: AdminCategoryListItem[], filters: AdminCategoryFilters) {
  const keyword = filters.q.toLocaleLowerCase();
  return items.filter((item) => {
    if (keyword && !item.searchText.includes(keyword)) return false;
    if (filters.status === "active" && !item.isActive) return false;
    if (filters.status === "disabled" && item.isActive) return false;
    if (filters.content === "complete" && !item.contentComplete) return false;
    if (filters.content === "language-incomplete" && item.languageComplete) return false;
    if (filters.content === "seo-incomplete" && item.seoStatus === "complete") return false;
    return true;
  });
}

export function sortAdminCategories(items: AdminCategoryListItem[], sort: AdminCategorySort) {
  const sorted = [...items];
  if (sort === "products-desc") {
    return sorted.sort((left, right) => right.productsCount - left.productsCount || left.name.localeCompare(right.name));
  }
  if (sort === "updated-desc") {
    return sorted.sort((left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt) || left.id.localeCompare(right.id));
  }
  if (sort === "name-asc") {
    return sorted.sort((left, right) => left.name.localeCompare(right.name, "zh-CN") || left.id.localeCompare(right.id));
  }
  return sorted.sort((left, right) => left.sortOrder - right.sortOrder || Date.parse(left.createdAt) - Date.parse(right.createdAt) || left.id.localeCompare(right.id));
}
