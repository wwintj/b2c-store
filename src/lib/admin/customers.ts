import "server-only";

import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type CustomerSource = "registered_user" | "order_customer" | "inquiry_customer";

export type CustomerOverviewItem = {
  key: string;
  email: string;
  name: string;
  phone: string;
  companyName: string;
  sources: CustomerSource[];
  orderCount: number;
  inquiryCount: number;
  totalSpent: number;
  currency: string;
  lastActivityAt: Date | null;
};

export type CustomerActivityItem = {
  type: "registered" | "order" | "inquiry";
  label: string;
  at: Date;
  href?: string;
};

export type CustomerAdminNoteItem = {
  id: string;
  customerEmail: string;
  content: string;
  actorUserId: string | null;
  actorName: string | null;
  actorEmail: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export const customerSourceMeta: Record<CustomerSource, { label: string; badgeClassName: string }> = {
  registered_user: {
    label: "注册用户",
    badgeClassName:
      "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/30 dark:text-blue-300"
  },
  order_customer: {
    label: "订单客户",
    badgeClassName:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300"
  },
  inquiry_customer: {
    label: "询盘客户",
    badgeClassName:
      "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300"
  }
};

export function normalizeCustomerEmail(email: string | null | undefined) {
  return email?.trim().toLowerCase() || "";
}

function decodeCustomerKey(customerKey: string) {
  try {
    return decodeURIComponent(customerKey);
  } catch {
    return "";
  }
}

function displayNameFromEmail(email: string) {
  return email.split("@")[0] || "-";
}

function decimalToNumber(value: Prisma.Decimal | number | string | null | undefined) {
  if (value === null || value === undefined) return 0;
  return typeof value === "object" && "toString" in value ? Number(value.toString()) : Number(value);
}

function latestDate(...values: (Date | null | undefined)[]) {
  const valid = values.filter((value): value is Date => Boolean(value));
  if (!valid.length) return null;
  return valid.reduce((latest, value) => (value.getTime() > latest.getTime() ? value : latest));
}

function addSource(sources: Set<CustomerSource>, source: CustomerSource) {
  sources.add(source);
}

function createCustomer(email: string): CustomerOverviewItem & { sourceSet: Set<CustomerSource> } {
  return {
    key: encodeURIComponent(email),
    email,
    name: displayNameFromEmail(email),
    phone: "",
    companyName: "",
    sources: [],
    sourceSet: new Set<CustomerSource>(),
    orderCount: 0,
    inquiryCount: 0,
    totalSpent: 0,
    currency: "USD",
    lastActivityAt: null
  };
}

function finalizeCustomer(customer: CustomerOverviewItem & { sourceSet: Set<CustomerSource> }): CustomerOverviewItem {
  return {
    ...customer,
    sources: Array.from(customer.sourceSet)
  };
}

function matchesKeyword(customer: CustomerOverviewItem, keyword: string) {
  if (!keyword) return true;
  const haystack = [
    customer.name,
    customer.email,
    customer.phone,
    customer.companyName
  ].join(" ").toLowerCase();
  return haystack.includes(keyword.toLowerCase());
}

function matchesSource(customer: CustomerOverviewItem, source: CustomerSource | "all") {
  return source === "all" || customer.sources.includes(source);
}

export async function getCustomerOverview({
  q,
  source,
  page,
  pageSize
}: {
  q?: string;
  source?: string;
  page?: string;
  pageSize?: string;
}) {
  noStore();

  const keyword = q?.trim() || "";
  const selectedSource: CustomerSource | "all" =
    source === "registered_user" || source === "order_customer" || source === "inquiry_customer" ? source : "all";
  const parsedPage = Number.parseInt(page || "1", 10);
  const selectedPageInput = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const parsedPageSize = Number.parseInt(pageSize || "20", 10);
  const selectedPageSize = [20, 50, 100].includes(parsedPageSize) ? parsedPageSize : 20;

  try {
    const [users, orders, inquiries] = await Promise.all([
      prisma.user.findMany({
        where: { role: "customer" },
        select: { email: true, name: true, createdAt: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
        take: 2000
      }),
      prisma.order.findMany({
        where: { deletedAt: null },
        select: {
          email: true,
          name: true,
          phone: true,
          shippingName: true,
          shippingPhone: true,
          totalAmount: true,
          currency: true,
          createdAt: true,
          updatedAt: true
        },
        orderBy: { updatedAt: "desc" },
        take: 3000
      }),
      prisma.contactMessage.findMany({
        select: {
          email: true,
          name: true,
          phone: true,
          companyName: true,
          createdAt: true,
          updatedAt: true
        },
        orderBy: { updatedAt: "desc" },
        take: 3000
      })
    ]);

    const customers = new Map<string, CustomerOverviewItem & { sourceSet: Set<CustomerSource> }>();
    const get = (email: string) => {
      const normalized = normalizeCustomerEmail(email);
      if (!normalized) return null;
      const existing = customers.get(normalized);
      if (existing) return existing;
      const created = createCustomer(normalized);
      customers.set(normalized, created);
      return created;
    };

    users.forEach((user) => {
      const customer = get(user.email);
      if (!customer) return;
      addSource(customer.sourceSet, "registered_user");
      if (user.name) customer.name = user.name;
      customer.lastActivityAt = latestDate(customer.lastActivityAt, user.updatedAt, user.createdAt);
    });

    orders.forEach((order) => {
      const customer = get(order.email);
      if (!customer) return;
      addSource(customer.sourceSet, "order_customer");
      customer.orderCount += 1;
      customer.totalSpent += decimalToNumber(order.totalAmount);
      customer.currency = order.currency || customer.currency;
      customer.name = customer.name === displayNameFromEmail(customer.email)
        ? order.name || order.shippingName || customer.name
        : customer.name;
      customer.phone = order.shippingPhone || order.phone || customer.phone;
      customer.lastActivityAt = latestDate(customer.lastActivityAt, order.updatedAt, order.createdAt);
    });

    inquiries.forEach((inquiry) => {
      const customer = get(inquiry.email);
      if (!customer) return;
      addSource(customer.sourceSet, "inquiry_customer");
      customer.inquiryCount += 1;
      customer.name = customer.name === displayNameFromEmail(customer.email) ? inquiry.name || customer.name : customer.name;
      customer.phone = inquiry.phone || customer.phone;
      customer.companyName = inquiry.companyName || customer.companyName;
      customer.lastActivityAt = latestDate(customer.lastActivityAt, inquiry.updatedAt, inquiry.createdAt);
    });

    const allCustomers = Array.from(customers.values()).map(finalizeCustomer);
    const filtered = allCustomers
      .filter((customer) => matchesKeyword(customer, keyword))
      .filter((customer) => matchesSource(customer, selectedSource))
      .sort((a, b) => (b.lastActivityAt?.getTime() || 0) - (a.lastActivityAt?.getTime() || 0));
    const pageCount = Math.max(1, Math.ceil(filtered.length / selectedPageSize));
    const selectedPage = Math.min(selectedPageInput, pageCount);
    const offset = (selectedPage - 1) * selectedPageSize;

    return {
      customers: filtered.slice(offset, offset + selectedPageSize),
      totalFiltered: filtered.length,
      pageCount,
      selectedPage,
      selectedPageSize,
      selectedSource,
      query: keyword,
      hasError: false,
      stats: {
        total: allCustomers.length,
        registeredUsers: allCustomers.filter((customer) => customer.sources.includes("registered_user")).length,
        orderCustomers: allCustomers.filter((customer) => customer.sources.includes("order_customer")).length,
        inquiryCustomers: allCustomers.filter((customer) => customer.sources.includes("inquiry_customer")).length,
        hasOrders: allCustomers.filter((customer) => customer.orderCount > 0).length,
        hasInquiries: allCustomers.filter((customer) => customer.inquiryCount > 0).length
      }
    };
  } catch {
    return {
      customers: [],
      totalFiltered: 0,
      pageCount: 1,
      selectedPage: selectedPageInput,
      selectedPageSize,
      selectedSource,
      query: keyword,
      hasError: true,
      stats: {
        total: 0,
        registeredUsers: 0,
        orderCustomers: 0,
        inquiryCustomers: 0,
        hasOrders: 0,
        hasInquiries: 0
      }
    };
  }
}

export async function getCustomerDetail(customerKey: string) {
  noStore();

  const email = normalizeCustomerEmail(decodeCustomerKey(customerKey));
  if (!email) {
    return { email, customer: null, orders: [], inquiries: [], activities: [], adminNotes: [], hasError: false };
  }

  try {
    const [user, orders, inquiries, adminNotes] = await Promise.all([
      prisma.user.findFirst({
        where: { email, role: "customer" },
        select: { email: true, name: true, createdAt: true, updatedAt: true }
      }),
      prisma.order.findMany({
        where: { email, deletedAt: null },
        select: {
          id: true,
          orderNumber: true,
          name: true,
          phone: true,
          shippingName: true,
          shippingPhone: true,
          status: true,
          paymentStatus: true,
          totalAmount: true,
          currency: true,
          createdAt: true,
          updatedAt: true
        },
        orderBy: { createdAt: "desc" },
        take: 50
      }),
      prisma.contactMessage.findMany({
        where: { email },
        select: {
          id: true,
          name: true,
          phone: true,
          companyName: true,
          subject: true,
          message: true,
          status: true,
          priority: true,
          createdAt: true,
          updatedAt: true
        },
        orderBy: { createdAt: "desc" },
        take: 50
      }),
      prisma.customerAdminNote.findMany({
        where: { customerEmail: email, deletedAt: null },
        select: {
          id: true,
          customerEmail: true,
          content: true,
          actorUserId: true,
          actorName: true,
          actorEmail: true,
          createdAt: true,
          updatedAt: true
        },
        orderBy: [
          { updatedAt: "desc" },
          { createdAt: "desc" }
        ],
        take: 100
      })
    ]);

    if (!user && !orders.length && !inquiries.length) {
      return { email, customer: null, orders, inquiries, activities: [], adminNotes, hasError: false };
    }

    const sources = new Set<CustomerSource>();
    if (user) sources.add("registered_user");
    if (orders.length) sources.add("order_customer");
    if (inquiries.length) sources.add("inquiry_customer");
    const latestOrder = orders[0] || null;
    const latestInquiry = inquiries[0] || null;
    const totalSpent = orders.reduce((sum, order) => sum + decimalToNumber(order.totalAmount), 0);
    const name =
      user?.name ||
      latestOrder?.shippingName ||
      latestOrder?.name ||
      latestInquiry?.name ||
      displayNameFromEmail(email);
    const customer = {
      key: encodeURIComponent(email),
      email,
      name,
      phone: latestOrder?.shippingPhone || latestOrder?.phone || latestInquiry?.phone || "",
      companyName: latestInquiry?.companyName || "",
      sources: Array.from(sources),
      orderCount: orders.length,
      inquiryCount: inquiries.length,
      totalSpent,
      currency: latestOrder?.currency || "USD",
      lastActivityAt: latestDate(user?.updatedAt, latestOrder?.createdAt, latestInquiry?.createdAt),
      latestOrderAt: latestOrder?.createdAt || null,
      latestInquiryAt: latestInquiry?.createdAt || null,
      registeredAt: user?.createdAt || null
    };
    const activities: CustomerActivityItem[] = [
      ...(user ? [{ type: "registered" as const, label: "注册账号", at: user.createdAt }] : []),
      ...orders.map((order) => ({
        type: "order" as const,
        label: `创建订单 ${order.orderNumber}`,
        at: order.createdAt,
        href: `/admin/orders/${order.id}`
      })),
      ...inquiries.map((inquiry) => ({
        type: "inquiry" as const,
        label: `提交询盘 ${inquiry.subject || inquiry.message.slice(0, 30)}`,
        at: inquiry.createdAt,
        href: `/admin/contact/messages/${inquiry.id}`
      }))
    ].sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 20);

    return { email, customer, orders, inquiries, activities, adminNotes, hasError: false };
  } catch {
    return { email, customer: null, orders: [], inquiries: [], activities: [], adminNotes: [], hasError: true };
  }
}
