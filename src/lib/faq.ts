import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import type { Locale } from "@/i18n/routing";
import {
  getFaqTranslationCompleteness,
  resolveFaqCategoryLocale,
  resolveFaqItemLocale,
  type FaqTranslationCompleteness
} from "@/lib/faq-localization";
import { prisma } from "@/lib/prisma";

export function normalizeFaqSlug(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function createFaqSlugFallback(prefix = "faq") {
  return `${prefix}-${Date.now().toString(36)}`;
}

export type AdminFaqFilters = {
  query?: string;
  categoryId?: string;
  status?: string;
  completeness?: string;
  page?: number;
  pageSize?: number;
};

const validCompleteness = new Set<FaqTranslationCompleteness>([
  "complete",
  "partial",
  "legacy",
  "empty"
]);

export async function getAdminFaqData(filters: AdminFaqFilters) {
  noStore();
  const query = filters.query?.trim() || "";
  const selectedStatus = filters.status === "published" || filters.status === "draft"
    ? filters.status
    : "all";
  const selectedCategoryId = filters.categoryId?.trim() || "all";
  const selectedCompleteness = validCompleteness.has(filters.completeness as FaqTranslationCompleteness)
    ? filters.completeness as FaqTranslationCompleteness
    : "all";
  const pageSize = filters.pageSize === 50 ? 50 : 20;
  const requestedPage = Math.max(1, Math.trunc(filters.page || 1));

  const where: Prisma.FaqItemWhereInput = {
    ...(selectedCategoryId === "uncategorized"
      ? { categoryId: null }
      : selectedCategoryId !== "all"
        ? { categoryId: selectedCategoryId }
        : {}),
    ...(selectedStatus !== "all" ? { isPublished: selectedStatus === "published" } : {}),
    ...(query
      ? {
          OR: [
            { question: { contains: query } },
            { answer: { contains: query } },
            {
              translations: {
                some: {
                  OR: [
                    { question: { contains: query } },
                    { answer: { contains: query } }
                  ]
                }
              }
            }
          ]
        }
      : {})
  };

  const [categories, candidates] = await Promise.all([
    prisma.faqCategory.findMany({
      include: {
        translations: true,
        _count: { select: { items: true } }
      },
      orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }]
    }),
    prisma.faqItem.findMany({
      where,
      include: {
        translations: true,
        category: { include: { translations: true } }
      },
      orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }]
    })
  ]);

  const filteredItems = candidates
    .map((item) => ({
      ...item,
      translationStatus: getFaqTranslationCompleteness(item)
    }))
    .filter((item) => (
      selectedCompleteness === "all" || item.translationStatus.status === selectedCompleteness
    ));
  const total = filteredItems.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, totalPages);
  const items = filteredItems.slice((page - 1) * pageSize, page * pageSize);

  return {
    categories,
    items,
    query,
    selectedCategoryId,
    selectedStatus,
    selectedCompleteness,
    page,
    pageSize,
    total,
    totalPages
  };
}

export async function getAdminFaqCategories(query?: string) {
  noStore();
  const keyword = query?.trim() || "";
  return prisma.faqCategory.findMany({
    where: keyword
      ? {
          OR: [
            { name: { contains: keyword } },
            { slug: { contains: keyword } },
            {
              translations: {
                some: {
                  OR: [
                    { name: { contains: keyword } },
                    { description: { contains: keyword } }
                  ]
                }
              }
            }
          ]
        }
      : undefined,
    include: {
      translations: true,
      _count: { select: { items: true } }
    },
    orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }]
  });
}

export async function getFaqCategoryForEdit(id: string) {
  noStore();
  return prisma.faqCategory.findUnique({
    where: { id },
    include: {
      translations: true,
      _count: { select: { items: true } }
    }
  });
}

export async function getFaqItemForEdit(id: string) {
  noStore();
  const [item, categories] = await Promise.all([
    prisma.faqItem.findUnique({
      where: { id },
      include: {
        translations: true,
        category: { include: { translations: true } }
      }
    }),
    getFaqCategoriesForForm()
  ]);
  return { item, categories };
}

export async function getFaqCategoriesForForm() {
  noStore();
  return prisma.faqCategory.findMany({
    include: { translations: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }]
  });
}

export type LocalizedFaqItem = {
  id: string;
  question: string;
  answer: string;
  sortOrder: number;
  resolvedLocale: Locale | "legacy";
};

export type LocalizedFaqGroup = {
  id: string;
  name: string;
  description: string;
  sortOrder: number;
  isVirtual: boolean;
  items: LocalizedFaqItem[];
};

export async function getLocalizedPublishedFaqs(
  locale: Locale,
  uncategorizedName: string
): Promise<LocalizedFaqGroup[]> {
  noStore();
  const [categories, uncategorizedItems] = await Promise.all([
    prisma.faqCategory.findMany({
      where: {
        isActive: true,
        items: { some: { isPublished: true } }
      },
      include: {
        translations: true,
        items: {
          where: { isPublished: true },
          include: { translations: true },
          orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }]
        }
      },
      orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }]
    }),
    prisma.faqItem.findMany({
      where: { isPublished: true, categoryId: null },
      include: { translations: true },
      orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }]
    })
  ]);

  const groups = categories.flatMap((category) => {
    const localizedCategory = resolveFaqCategoryLocale(category, locale);
    if (!localizedCategory.name) return [];
    const items = category.items.flatMap((item) => {
      const localized = resolveFaqItemLocale(item, locale);
      return localized.question && localized.answer && localized.resolvedLocale
        ? [{
            id: item.id,
            question: localized.question,
            answer: localized.answer,
            sortOrder: item.sortOrder,
            resolvedLocale: localized.resolvedLocale
          }]
        : [];
    });
    if (!items.length) return [];
    return [{
      id: category.id,
      name: localizedCategory.name,
      description: localizedCategory.description,
      sortOrder: category.sortOrder,
      isVirtual: false,
      items
    }];
  });

  const uncategorized = uncategorizedItems.flatMap((item) => {
    const localized = resolveFaqItemLocale(item, locale);
    return localized.question && localized.answer && localized.resolvedLocale
      ? [{
          id: item.id,
          question: localized.question,
          answer: localized.answer,
          sortOrder: item.sortOrder,
          resolvedLocale: localized.resolvedLocale
        }]
      : [];
  });

  if (uncategorized.length) {
    groups.push({
      id: "uncategorized",
      name: uncategorizedName,
      description: "",
      sortOrder: Number.MAX_SAFE_INTEGER,
      isVirtual: true,
      items: uncategorized
    });
  }

  return groups;
}

// Retained for callers that still need the raw legacy-compatible records.
export async function getPublishedFaqs() {
  noStore();
  return prisma.faqCategory.findMany({
    where: {
      isActive: true,
      items: { some: { isPublished: true } }
    },
    include: {
      translations: true,
      items: {
        where: { isPublished: true },
        include: { translations: true },
        orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }]
      }
    },
    orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }]
  });
}
