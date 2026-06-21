import "server-only";

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const subscriberStatuses = ["confirmed", "unsubscribed", "pending", "bounced", "complained", "blocked"] as const;

export function emailSubscriberWhere(filters: { q?: string; status?: string; locale?: string; source?: string }): Prisma.EmailSubscriberWhereInput {
  const where: Prisma.EmailSubscriberWhereInput = {};
  if (filters.q?.trim()) where.normalizedEmail = { contains: filters.q.trim().toLowerCase() };
  if (filters.status && subscriberStatuses.includes(filters.status as (typeof subscriberStatuses)[number])) where.status = filters.status;
  if (filters.locale) where.locale = filters.locale;
  if (filters.source) where.source = filters.source;
  return where;
}

export async function getEmailSubscriberStats() {
  const now = new Date();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const [total, confirmed, unsubscribed, todayCount, monthCount] = await Promise.all([
    prisma.emailSubscriber.count(), prisma.emailSubscriber.count({ where: { status: "confirmed" } }),
    prisma.emailSubscriber.count({ where: { status: "unsubscribed" } }), prisma.emailSubscriber.count({ where: { createdAt: { gte: today } } }),
    prisma.emailSubscriber.count({ where: { createdAt: { gte: month } } })
  ]);
  return { total, confirmed, unsubscribed, today: todayCount, month: monthCount };
}
