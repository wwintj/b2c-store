import { Prisma } from "@prisma/client";
import { unstable_noStore as noStore } from "next/cache";
import { prisma } from "@/lib/prisma";
import { formatFullPhone } from "@/lib/country-calling-codes";

export const contactMessageStatuses = ["new", "read", "in_progress", "resolved", "archived", "spam"] as const;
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
  new: "新询盘",
  read: "已讀",
  in_progress: "跟进中",
  resolved: "已回复",
  archived: "已关闭",
  spam: "垃圾信息"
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
  query,
  range,
  page,
  pageSize
}: {
  status?: string;
  source?: string;
  category?: string;
  priority?: string;
  query?: string;
  range?: string;
  page?: string;
  pageSize?: string;
}) {
  noStore();

  const normalizedStatus =
    status === "all" || !status ? "all" : normalizeContactStatus(status);
  const normalizedCategory =
    category === "all" || !category ? "all" : normalizeContactCategory(category);
  const normalizedPriority =
    priority === "all" || !priority ? "all" : normalizeContactPriority(priority);
  const keyword = readSearchString(query);
  const normalizedRange = range === "today" || range === "7d" || range === "30d" ? range : "all";
  const normalizedSource =
    source === "guest" || source === "customer" || source === "unread" ? source : "all";
  const parsedPage = Number.parseInt(page || "1", 10);
  const normalizedPage = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const parsedPageSize = Number.parseInt(pageSize || "20", 10);
  const normalizedPageSize = [10, 20, 50, 100].includes(parsedPageSize) ? parsedPageSize : 20;
  const since =
    normalizedRange === "today"
      ? new Date(new Date().setHours(0, 0, 0, 0))
      : normalizedRange === "7d"
        ? new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
        : normalizedRange === "30d"
          ? new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
          : null;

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
    ...(since ? [{ createdAt: { gte: since } }] : []),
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
  const hasSourceFilter = Object.keys(sourceWhere).length > 0;
  const sourceScopedWhere = hasSourceFilter ? sourceWhere : undefined;
  const countWithSource = (extra?: Prisma.ContactMessageWhereInput): Prisma.ContactMessageWhereInput | undefined => {
    if (!extra) return sourceScopedWhere;
    return hasSourceFilter ? { AND: [sourceWhere, extra] } : extra;
  };

  try {
    const [totalFiltered, total, newCount, inProgressCount, highPriorityCount, recent7DaysCount] = await Promise.all([
      prisma.contactMessage.count({ where }),
      prisma.contactMessage.count({ where: sourceScopedWhere }),
      prisma.contactMessage.count({ where: countWithSource({ status: "new" }) }),
      prisma.contactMessage.count({ where: countWithSource({ status: "in_progress" }) }),
      prisma.contactMessage.count({ where: countWithSource({ priority: "high" }) }),
      prisma.contactMessage.count({ where: countWithSource({ createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } }) })
    ]);
    const pageCount = Math.max(1, Math.ceil(totalFiltered / normalizedPageSize));
    const selectedPage = Math.min(normalizedPage, pageCount);
    const messages = await prisma.contactMessage.findMany({
      where,
      orderBy: {
        createdAt: "desc"
      },
      skip: (selectedPage - 1) * normalizedPageSize,
      take: normalizedPageSize,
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
        adminNote: true,
        handledAt: true,
        createdAt: true,
          replies: {
            where: { senderType: "customer", readByAdminAt: null },
            select: { id: true },
            take: 1
          },
          followUpNotes: {
            where: { deletedAt: null },
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              content: true,
              createdAt: true,
              updatedAt: true
            }
          },
          activities: {
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              type: true,
              title: true,
              description: true,
              fromValue: true,
              toValue: true,
              metadata: true,
              actorUserId: true,
              actorName: true,
              actorEmail: true,
              createdAt: true
            }
          }
        }
      });

    return {
      selectedStatus: normalizedStatus,
      selectedSource: normalizedSource,
      selectedCategory: normalizedCategory,
      selectedPriority: normalizedPriority,
      selectedRange: normalizedRange,
      selectedPage,
      selectedPageSize: normalizedPageSize,
      pageCount,
      totalFiltered,
      query: keyword,
      messages,
      stats: {
        total,
        newCount,
        inProgressCount,
        highPriorityCount,
        recent7DaysCount
      },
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
        selectedRange: normalizedRange,
        selectedPage: normalizedPage,
        selectedPageSize: normalizedPageSize,
        pageCount: 1,
        totalFiltered: 0,
        query: keyword,
        messages: [],
        stats: {
          total: 0,
          newCount: 0,
          inProgressCount: 0,
          highPriorityCount: 0,
          recent7DaysCount: 0
        },
        migrationPending: true,
        hasError: false
      };
    }

    return {
      selectedStatus: normalizedStatus,
      selectedSource: normalizedSource,
      selectedCategory: normalizedCategory,
      selectedPriority: normalizedPriority,
      selectedRange: normalizedRange,
      selectedPage: normalizedPage,
      selectedPageSize: normalizedPageSize,
      pageCount: 1,
      totalFiltered: 0,
      query: keyword,
      messages: [],
      stats: {
        total: 0,
        newCount: 0,
        inProgressCount: 0,
        highPriorityCount: 0,
        recent7DaysCount: 0
      },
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
        },
        followUpNotes: {
          where: { deletedAt: null },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            content: true,
            createdAt: true,
            updatedAt: true
          }
        },
        activities: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            type: true,
            title: true,
            description: true,
            fromValue: true,
            toValue: true,
            metadata: true,
            actorUserId: true,
            actorName: true,
            actorEmail: true,
            createdAt: true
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
