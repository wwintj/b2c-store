import { Prisma } from "@prisma/client";
import { unstable_noStore as noStore } from "next/cache";
import { prisma } from "@/lib/prisma";
import { formatFullPhone } from "@/lib/country-calling-codes";

export const contactMessageStatuses = ["new", "read", "replied", "archived"] as const;

export type ContactMessageStatus = (typeof contactMessageStatuses)[number];

export const contactStatusLabels: Record<ContactMessageStatus, string> = {
  new: "新留言",
  read: "已讀",
  replied: "已處理",
  archived: "已歸檔"
};

export function normalizeContactStatus(value: string | undefined | null): ContactMessageStatus {
  return value === "read" || value === "replied" || value === "archived" ? value : "new";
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
  query
}: {
  status?: string;
  query?: string;
}) {
  noStore();

  const normalizedStatus =
    status === "all" || !status ? "all" : normalizeContactStatus(status);
  const keyword = readSearchString(query);

  const where =
    normalizedStatus === "all" && !keyword
      ? undefined
      : {
          ...(normalizedStatus !== "all" ? { status: normalizedStatus } : {}),
          ...(keyword
            ? {
                OR: [
                  { name: { contains: keyword } },
                  { companyName: { contains: keyword } },
                  { email: { contains: keyword } },
                  { subject: { contains: keyword } },
                  { message: { contains: keyword } },
                  { phoneNumber: { contains: keyword } }
                ]
              }
            : {})
        };

  try {
    const messages = await prisma.contactMessage.findMany({
      where,
      orderBy: {
        createdAt: "desc"
      },
      select: {
        id: true,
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
        createdAt: true
      }
    });

    return {
      selectedStatus: normalizedStatus,
      query: keyword,
      messages,
      migrationPending: false,
      hasError: false
    };
  } catch (error) {
    if (isContactMigrationPendingError(error)) {
      return {
        selectedStatus: normalizedStatus,
        query: keyword,
        messages: [],
        migrationPending: true,
        hasError: false
      };
    }

    return {
      selectedStatus: normalizedStatus,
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
