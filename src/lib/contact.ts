import { Prisma } from "@prisma/client";
import { unstable_noStore as noStore } from "next/cache";
import { prisma } from "@/lib/prisma";
import { formatFullPhone } from "@/lib/country-calling-codes";
import { getSiteSettings } from "@/lib/settings/site-settings";
import { addZonedCalendarDays, getZonedCalendarDate, zonedDateTimeToUtc } from "@/lib/site-time-zone";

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
  read: "已读",
  in_progress: "跟进中",
  resolved: "已处理",
  archived: "已关闭",
  spam: "垃圾信息"
};

export const contactCategoryLabels: Record<ContactMessageCategory, string> = {
  general: "一般咨询",
  product: "产品问题",
  order: "订单问题",
  payment: "支付问题",
  shipping: "物流问题",
  after_sales: "售后支持",
  business: "商务合作",
  other: "其他"
};

export const contactPriorityLabels: Record<ContactMessagePriority, string> = {
  low: "低",
  normal: "普通",
  high: "高",
  urgent: "紧急"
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
  audience = "all",
  category,
  priority,
  query,
  range,
  attention,
  sort,
  page,
  pageSize
}: {
  status?: string;
  audience?: "guest" | "customer" | "all";
  category?: string;
  priority?: string;
  query?: string;
  range?: string;
  attention?: string;
  sort?: string;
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
  const keyword = readSearchString(query).slice(0, 100);
  const normalizedRange = range === "today" || range === "7d" || range === "30d" ? range : "all";
  const normalizedAttention = attention === "unread_reply" || attention === "important" ? attention : "all";
  const normalizedSort = sort === "oldest" || sort === "recently_updated" ? sort : "newest";
  const normalizedAudience = audience === "guest" || audience === "customer" ? audience : "all";
  const parsedPage = Number.parseInt(page || "1", 10);
  const normalizedPage = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const parsedPageSize = Number.parseInt(pageSize || "20", 10);
  const normalizedPageSize = parsedPageSize === 50 ? 50 : 20;
  const now = new Date();
  const { siteTimeZone } = await getSiteSettings();
  const today = getZonedCalendarDate(now, siteTimeZone);
  const rangeStartDate =
    normalizedRange === "today"
      ? today
      : normalizedRange === "7d"
        ? addZonedCalendarDays(today, -6)
        : normalizedRange === "30d"
          ? addZonedCalendarDays(today, -29)
          : null;
  const since = rangeStartDate ? zonedDateTimeToUtc(rangeStartDate, siteTimeZone) : null;
  const recent7DaysStart = zonedDateTimeToUtc(addZonedCalendarDays(today, -6), siteTimeZone);

  const audienceWhere: Prisma.ContactMessageWhereInput =
    normalizedAudience === "guest"
      ? { userId: null }
      : normalizedAudience === "customer"
        ? { userId: { not: null } }
        : {};
  const attentionWhere: Prisma.ContactMessageWhereInput =
    normalizedAttention === "unread_reply"
      ? { replies: { some: { senderType: "customer", readByAdminAt: null } } }
      : normalizedAttention === "important"
        ? { priority: { in: ["high", "urgent"] } }
        : {};

  const conditions: Prisma.ContactMessageWhereInput[] = [
    audienceWhere,
    attentionWhere,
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
  const activeConditions = conditions.filter((condition) => Object.keys(condition).length > 0);
  const where = activeConditions.length ? { AND: activeConditions } : undefined;
  const hasAudienceFilter = Object.keys(audienceWhere).length > 0;
  const audienceScopedWhere = hasAudienceFilter ? audienceWhere : undefined;
  const countWithAudience = (extra?: Prisma.ContactMessageWhereInput): Prisma.ContactMessageWhereInput | undefined => {
    if (!extra) return audienceScopedWhere;
    return hasAudienceFilter ? { AND: [audienceWhere, extra] } : extra;
  };

  try {
    const [totalFiltered, total, newCount, unreadReplyCount, inProgressCount, importantCount, recent7DaysCount] = await Promise.all([
      prisma.contactMessage.count({ where }),
      prisma.contactMessage.count({ where: audienceScopedWhere }),
      prisma.contactMessage.count({ where: countWithAudience({ status: "new" }) }),
      prisma.contactMessage.count({
        where: countWithAudience({ replies: { some: { senderType: "customer", readByAdminAt: null } } })
      }),
      prisma.contactMessage.count({ where: countWithAudience({ status: "in_progress" }) }),
      prisma.contactMessage.count({ where: countWithAudience({ priority: { in: ["high", "urgent"] } }) }),
      prisma.contactMessage.count({ where: countWithAudience({ createdAt: { gte: recent7DaysStart, lte: now } }) })
    ]);
    const pageCount = Math.max(1, Math.ceil(totalFiltered / normalizedPageSize));
    const selectedPage = Math.min(normalizedPage, pageCount);
    const messages = await prisma.contactMessage.findMany({
      where,
      orderBy:
        normalizedSort === "oldest"
          ? { createdAt: "asc" }
          : normalizedSort === "recently_updated"
            ? { updatedAt: "desc" }
            : { createdAt: "desc" },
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
        updatedAt: true,
        _count: {
          select: {
            replies: true,
            followUpNotes: { where: { deletedAt: null } }
          }
        },
        replies: {
          where: { senderType: "customer", readByAdminAt: null },
          select: { id: true },
          take: 1
        },
        followUpNotes: {
          where: { deletedAt: null },
          orderBy: { createdAt: "desc" },
          take: 1,
          select: {
            id: true,
            createdAt: true
          }
        }
      }
      });

    return {
      selectedStatus: normalizedStatus,
      selectedAudience: normalizedAudience,
      selectedCategory: normalizedCategory,
      selectedPriority: normalizedPriority,
      selectedRange: normalizedRange,
      selectedAttention: normalizedAttention,
      selectedSort: normalizedSort,
      selectedPage,
      selectedPageSize: normalizedPageSize,
      pageCount,
      totalFiltered,
      query: keyword,
      messages,
      stats: {
        total,
        newCount,
        unreadReplyCount,
        inProgressCount,
        importantCount,
        recent7DaysCount
      },
      migrationPending: false,
      hasError: false
    };
  } catch (error) {
    if (isContactMigrationPendingError(error)) {
      return {
        selectedStatus: normalizedStatus,
        selectedAudience: normalizedAudience,
        selectedCategory: normalizedCategory,
        selectedPriority: normalizedPriority,
        selectedRange: normalizedRange,
        selectedAttention: normalizedAttention,
        selectedSort: normalizedSort,
        selectedPage: normalizedPage,
        selectedPageSize: normalizedPageSize,
        pageCount: 1,
        totalFiltered: 0,
        query: keyword,
        messages: [],
        stats: {
          total: 0,
          newCount: 0,
          unreadReplyCount: 0,
          inProgressCount: 0,
          importantCount: 0,
          recent7DaysCount: 0
        },
        migrationPending: true,
        hasError: false
      };
    }

    return {
      selectedStatus: normalizedStatus,
      selectedAudience: normalizedAudience,
      selectedCategory: normalizedCategory,
      selectedPriority: normalizedPriority,
      selectedRange: normalizedRange,
      selectedAttention: normalizedAttention,
      selectedSort: normalizedSort,
      selectedPage: normalizedPage,
      selectedPageSize: normalizedPageSize,
      pageCount: 1,
      totalFiltered: 0,
      query: keyword,
      messages: [],
      stats: {
        total: 0,
        newCount: 0,
        unreadReplyCount: 0,
        inProgressCount: 0,
        importantCount: 0,
        recent7DaysCount: 0
      },
      migrationPending: false,
      hasError: true
    };
  }
}

export async function getContactMessageById(
  id: string,
  audience: "guest" | "customer" | "all" = "all"
) {
  noStore();

  try {
    const message = await prisma.contactMessage.findFirst({
      where: {
        id,
        ...(audience === "guest" ? { userId: null } : audience === "customer" ? { userId: { not: null } } : {})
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
