import { Prisma } from "@prisma/client";
import { unstable_noStore as noStore } from "next/cache";
import { prisma } from "@/lib/prisma";
import { formatFullPhone } from "@/lib/country-calling-codes";

export const contactMessageStatuses = ["new", "read", "in_progress", "resolved", "archived"] as const;
export const contactMessageCategories = [
  "general",
  "product",
  "order",
  "payment",
  "shipping",
  "after_sales",
  "business",
  "other"
] as const;
export const contactMessagePriorities = ["low", "normal", "high", "urgent"] as const;

export type ContactMessageStatus = (typeof contactMessageStatuses)[number];
export type ContactMessageCategory = (typeof contactMessageCategories)[number];
export type ContactMessagePriority = (typeof contactMessagePriorities)[number];

export const contactStatusLabels: Record<ContactMessageStatus, string> = {
  new: "新留言",
  read: "已讀",
  in_progress: "處理中",
  resolved: "已處理",
  archived: "已歸檔"
};

export const contactCategoryLabels: Record<ContactMessageCategory, string> = {
  general: "一般諮詢",
  product: "產品問題",
  order: "訂單問題",
  payment: "支付問題",
  shipping: "物流問題",
  after_sales: "售後支援",
  business: "商務合作",
  other: "其他"
};

export const contactPriorityLabels: Record<ContactMessagePriority, string> = {
  low: "低",
  normal: "普通",
  high: "高",
  urgent: "緊急"
};

export function normalizeContactStatus(value: string | undefined | null): ContactMessageStatus {
  if (value === "replied") return "resolved";
  return contactMessageStatuses.includes(value as ContactMessageStatus)
    ? (value as ContactMessageStatus)
    : "new";
}

export function normalizeContactCategory(value: string | undefined | null): ContactMessageCategory {
  return contactMessageCategories.includes(value as ContactMessageCategory)
    ? (value as ContactMessageCategory)
    : "general";
}

export function normalizeContactPriority(value: string | undefined | null): ContactMessagePriority {
  return contactMessagePriorities.includes(value as ContactMessagePriority)
    ? (value as ContactMessagePriority)
    : "normal";
}

export function contactMessagePhone(message: {
  phone?: string | null;
  phoneCountryCode?: string | null;
  phoneNumber?: string | null;
}) {
  const formatted = formatFullPhone({
    code: message.phoneCountryCode,
    number: message.phoneNumber
  });

  return formatted || message.phone || "";
}

function readSearchString(value: string | undefined) {
  return value?.trim() || "";
}

function isContactMigrationPendingError(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    (error.code === "P2021" || error.code === "P2022")
  );
}

export async function getContactMessages({
  status,
  source,
  category,
  priority,
  query
}: {
  status?: string;
  source?: string;
  category?: string;
  priority?: string;
  query?: string;
}) {
  noStore();

  const normalizedStatus =
    status === "all" || !status ? "all" : normalizeContactStatus(status);
  const normalizedCategory =
    category === "all" || !category ? "all" : normalizeContactCategory(category);
  const normalizedPriority =
    priority === "all" || !priority ? "all" : normalizeContactPriority(priority);
  const keyword = readSearchString(query);
  const normalizedSource =
    source === "guest" || source === "customer" || source === "unread" ? source : "all";

  const sourceWhere: Prisma.ContactMessageWhereInput =
    normalizedSource === "guest"
      ? { userId: null }
      : normalizedSource === "customer"
        ? { userId: { not: null } }
        : normalizedSource === "unread"
          ? {
              OR: [
                { status: "new" },
                { replies: { some: { senderType: "customer", readByAdminAt: null } } }
              ]
            }
          : {};

  const conditions: Prisma.ContactMessageWhereInput[] = [
    sourceWhere,
    ...(normalizedStatus !== "all" ? [{ status: normalizedStatus }] : []),
    ...(normalizedCategory !== "all" ? [{ category: normalizedCategory }] : []),
    ...(normalizedPriority !== "all" ? [{ priority: normalizedPriority }] : []),
    ...(keyword
      ? [{
          OR: [
            { name: { contains: keyword } },
            { companyName: { contains: keyword } },
            { email: { contains: keyword } },
            { subject: { contains: keyword } },
            { message: { contains: keyword } },
            { phone: { contains: keyword } },
            { phoneNumber: { contains: keyword } }
          ]
        }]
      : [])
  ];
  const where = conditions.length === 1 && Object.keys(sourceWhere).length === 0
    ? undefined
    : { AND: conditions };

  try {
    const messages = await prisma.contactMessage.findMany({
      where,
      orderBy: {
        createdAt: "desc"
      },
      select: {
        id: true,
        userId: true,
        name: true,
        companyName: true,
        email: true,
        phone: true,
        phoneCountryCode: true,
        phoneCountryName: true,
        phoneNumber: true,
        subject: true,
        message: true,
        status: true,
        category: true,
        priority: true,
        createdAt: true,
        replies: {
          where: { senderType: "customer", readByAdminAt: null },
          select: { id: true },
          take: 1
        }
      }
    });

    return {
      selectedStatus: normalizedStatus,
      selectedSource: normalizedSource,
      selectedCategory: normalizedCategory,
      selectedPriority: normalizedPriority,
      query: keyword,
      messages,
      migrationPending: false,
      hasError: false
    };
  } catch (error) {
    if (isContactMigrationPendingError(error)) {
      return {
        selectedStatus: normalizedStatus,
        selectedSource: normalizedSource,
        selectedCategory: normalizedCategory,
        selectedPriority: normalizedPriority,
        query: keyword,
        messages: [],
        migrationPending: true,
        hasError: false
      };
    }

    return {
      selectedStatus: normalizedStatus,
      selectedSource: normalizedSource,
      selectedCategory: normalizedCategory,
      selectedPriority: normalizedPriority,
      query: keyword,
      messages: [],
      migrationPending: false,
      hasError: true
    };
  }
}

export async function getContactMessageById(id: string) {
  noStore();

  try {
    const message = await prisma.contactMessage.findUnique({
      where: {
        id
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true
          }
        },
        replies: {
          orderBy: { sentAt: "desc" },
          include: {
            adminUser: {
              select: {
                id: true,
                name: true,
                email: true
              }
            },
            customerUser: {
              select: {
                id: true,
                name: true,
                email: true
              }
            }
          }
        }
      }
    });

    return {
      message,
      migrationPending: false,
      hasError: false
    };
  } catch (error) {
    if (isContactMigrationPendingError(error)) {
      return {
        message: null,
        migrationPending: true,
        hasError: false
      };
    }

    return {
      message: null,
      migrationPending: false,
      hasError: true
    };
  }
}

export async function getUnreadContactReplyCount({
  userId
}: {
  userId?: string | null;
}) {
  noStore();

  if (!userId) {
    return 0;
  }

  try {
    return prisma.contactMessageReply.count({
      where: {
        isInternal: false,
        senderType: "admin",
        readByCustomerAt: null,
        contactMessage: {
          userId
        }
      }
    });
  } catch {
    return 0;
  }
}
