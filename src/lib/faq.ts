import { unstable_noStore as noStore } from "next/cache";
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

export async function getAdminFaqData({
  query,
  categoryId,
  status
}: {
  query?: string;
  categoryId?: string;
  status?: string;
}) {
  noStore();
  const keyword = query?.trim() || "";
  const normalizedStatus = status === "published" || status === "draft" ? status : "all";
  const selectedCategoryId = categoryId?.trim() || "all";

  const [categories, items] = await Promise.all([
    prisma.faqCategory.findMany({
      orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }]
    }),
    prisma.faqItem.findMany({
      where: {
        ...(selectedCategoryId !== "all" ? { categoryId: selectedCategoryId } : {}),
        ...(normalizedStatus !== "all" ? { isPublished: normalizedStatus === "published" } : {}),
        ...(keyword
          ? {
              OR: [
                { question: { contains: keyword } },
                { answer: { contains: keyword } }
              ]
            }
          : {})
      },
      include: {
        category: true
      },
      orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }]
    })
  ]);

  return {
    categories,
    items,
    query: keyword,
    selectedCategoryId,
    selectedStatus: normalizedStatus
  };
}

export async function getFaqItemForEdit(id: string) {
  noStore();
  const [item, categories] = await Promise.all([
    prisma.faqItem.findUnique({
      where: { id },
      include: { category: true }
    }),
    prisma.faqCategory.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }]
    })
  ]);

  return { item, categories };
}

export async function getFaqCategoriesForForm() {
  noStore();
  return prisma.faqCategory.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }]
  });
}

export async function getPublishedFaqs() {
  noStore();
  return prisma.faqCategory.findMany({
    where: {
      isActive: true,
      items: {
        some: {
          isPublished: true
        }
      }
    },
    include: {
      items: {
        where: {
          isPublished: true
        },
        orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }]
      }
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }]
  });
}
