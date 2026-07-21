import "server-only";

import { Prisma } from "@prisma/client";
import { unstable_noStore as noStore } from "next/cache";
import { prisma } from "@/lib/prisma";
import {
  normalizeContactCategory,
  normalizeContactPriority,
  normalizeContactStatus
} from "@/lib/contact";
import type { CustomerTicketFilters } from "@/lib/admin/customer-tickets-ui";

function isMigrationPendingError(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && (error.code === "P2021" || error.code === "P2022");
}

export async function getAdminCustomerTickets(filters: CustomerTicketFilters) {
  noStore();

  const customerOnly: Prisma.ContactMessageWhereInput = { userId: { not: null } };
  const conditions: Prisma.ContactMessageWhereInput[] = [customerOnly];
  if (filters.status !== "all") conditions.push({ status: normalizeContactStatus(filters.status) });
  if (filters.category !== "all") conditions.push({ category: normalizeContactCategory(filters.category) });
  if (filters.priority !== "all") conditions.push({ priority: normalizeContactPriority(filters.priority) });
  if (filters.attention === "unread_reply") {
    conditions.push({
      status: { not: "archived" },
      replies: { some: { senderType: "customer", isInternal: false, readByAdminAt: null } }
    });
  }
  if (filters.attention === "important") conditions.push({ priority: { in: ["high", "urgent"] } });
  if (filters.q) {
    conditions.push({
      OR: [
        { name: { contains: filters.q } },
        { email: { contains: filters.q } },
        { subject: { contains: filters.q } },
        { message: { contains: filters.q } },
        { user: { is: { name: { contains: filters.q } } } },
        { user: { is: { email: { contains: filters.q } } } }
      ]
    });
  }
  const where: Prisma.ContactMessageWhereInput = { AND: conditions };

  try {
    const [totalFiltered, total, newCount, unreadReplyCount, inProgressCount, resolvedCount, archivedCount] = await Promise.all([
      prisma.contactMessage.count({ where }),
      prisma.contactMessage.count({ where: customerOnly }),
      prisma.contactMessage.count({ where: { ...customerOnly, status: "new" } }),
      prisma.contactMessage.count({
        where: {
          ...customerOnly,
          status: { not: "archived" },
          replies: { some: { senderType: "customer", isInternal: false, readByAdminAt: null } }
        }
      }),
      prisma.contactMessage.count({ where: { ...customerOnly, status: "in_progress" } }),
      prisma.contactMessage.count({ where: { ...customerOnly, status: "resolved" } }),
      prisma.contactMessage.count({ where: { ...customerOnly, status: "archived" } })
    ]);
    const pageCount = Math.max(1, Math.ceil(totalFiltered / filters.pageSize));
    const selectedPage = Math.min(filters.page, pageCount);
    const messages = await prisma.contactMessage.findMany({
      where,
      orderBy:
        filters.sort === "oldest"
          ? { createdAt: "asc" }
          : filters.sort === "newest"
            ? { createdAt: "desc" }
            : { updatedAt: "desc" },
      skip: (selectedPage - 1) * filters.pageSize,
      take: filters.pageSize,
      select: {
        id: true,
        userId: true,
        name: true,
        email: true,
        subject: true,
        message: true,
        status: true,
        category: true,
        priority: true,
        createdAt: true,
        updatedAt: true,
        user: { select: { id: true, name: true, email: true } },
        _count: { select: { replies: { where: { isInternal: false } } } },
        replies: {
          where: { isInternal: false },
          orderBy: { createdAt: "desc" },
          take: 1,
          select: {
            id: true,
            senderType: true,
            body: true,
            createdAt: true,
            readByAdminAt: true
          }
        },
        activities: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { createdAt: true }
        }
      }
    });
    const unreadReplyCounts = messages.length
      ? await prisma.contactMessageReply.groupBy({
          by: ["contactMessageId"],
          where: {
            contactMessageId: { in: messages.map((message) => message.id) },
            senderType: "customer",
            isInternal: false,
            readByAdminAt: null,
            contactMessage: { userId: { not: null } }
          },
          _count: { _all: true }
        })
      : [];
    const unreadByMessageId = new Map(unreadReplyCounts.map((item) => [item.contactMessageId, item._count._all]));

    return {
      messages: messages.map((message) => ({
        ...message,
        unreadCustomerReplyCount: unreadByMessageId.get(message.id) ?? 0
      })),
      totalFiltered,
      selectedPage,
      pageCount,
      stats: { total, newCount, unreadReplyCount, inProgressCount, resolvedCount, archivedCount },
      migrationPending: false,
      hasError: false
    };
  } catch (error) {
    const empty = {
      messages: [],
      totalFiltered: 0,
      selectedPage: filters.page,
      pageCount: 1,
      stats: { total: 0, newCount: 0, unreadReplyCount: 0, inProgressCount: 0, resolvedCount: 0, archivedCount: 0 }
    };
    if (isMigrationPendingError(error)) return { ...empty, migrationPending: true, hasError: false };
    return { ...empty, migrationPending: false, hasError: true };
  }
}

export async function getAdminCustomerTicketById(id: string) {
  noStore();

  try {
    const message = await prisma.contactMessage.findFirst({
      where: { id, userId: { not: null } },
      include: {
        user: { select: { id: true, name: true, email: true } },
        replies: {
          where: { isInternal: false },
          orderBy: { createdAt: "asc" },
          include: {
            adminUser: { select: { id: true, name: true, email: true } },
            customerUser: { select: { id: true, name: true, email: true } }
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
            actorName: true,
            actorEmail: true,
            createdAt: true
          }
        }
      }
    });
    return { message, migrationPending: false, hasError: false };
  } catch (error) {
    if (isMigrationPendingError(error)) return { message: null, migrationPending: true, hasError: false };
    return { message: null, migrationPending: false, hasError: true };
  }
}
