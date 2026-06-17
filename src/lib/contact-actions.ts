"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { getClientIp, getUserAgent } from "@/lib/auth/request-info";
import {
  getCountryNameByCallingCode,
  sanitizeDialCode
} from "@/lib/country-calling-codes";
import { adminUrl, notifyAdmin } from "@/lib/notifications";
import { adminContactMessageEmail } from "@/lib/notifications/email-templates";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { prisma } from "@/lib/prisma";
import {
  contactMessageStatuses,
  normalizeContactStatus
} from "@/lib/contact";
import { getContactSettings } from "@/lib/settings/contact-settings";
import type { Locale } from "@/i18n/routing";

const defaultSuccessMessage = "您的留言已提交，我們會盡快聯絡您。";

type ContactActionCopy = {
  formDisabled: string;
  required: string;
  invalidEmail: string;
  submitFailed: string;
  successDefault: string;
};

function readString(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function readLocale(formData: FormData): Locale {
  const locale = readString(formData.get("locale"));
  return locale === "en" || locale === "es" || locale === "fr" || locale === "ru" || locale === "ar"
    ? locale
    : "zh";
}

async function getContactActionCopy(locale: Locale): Promise<ContactActionCopy> {
  const messages = await import(`../../messages/${locale}.json`).then((module) => module.default);
  return messages.contact;
}

function getSuccessMessage(settingsMessage: string, copy: ContactActionCopy) {
  if (!settingsMessage || settingsMessage === defaultSuccessMessage) {
    return copy.successDefault;
  }

  return settingsMessage;
}

export async function submitContactMessage(formData: FormData) {
  const settings = await getContactSettings();
  const locale = readLocale(formData);
  const copy = await getContactActionCopy(locale);

  if (!settings.formEnabled) {
    return {
      ok: false,
      message: copy.formDisabled
    };
  }

  const honeypot = readString(formData.get("website"));
  if (honeypot) {
    return {
      ok: true,
      message: getSuccessMessage(settings.successMessage, copy)
    };
  }

  const name = readString(formData.get("name"));
  const companyName = readString(formData.get("companyName"));
  const email = readString(formData.get("email"));
  const phoneCountryCode = sanitizeDialCode(readString(formData.get("phoneCountryCode")));
  const phoneCountryName =
    readString(formData.get("phoneCountryName")) || getCountryNameByCallingCode(phoneCountryCode);
  const phoneNumber = readString(formData.get("phoneNumber"));
  const phone = phoneNumber ? `${phoneCountryCode} ${phoneNumber}` : "";
  const subject = readString(formData.get("subject"));
  const message = readString(formData.get("message"));

  if (!name || !email || !phoneCountryCode || !phoneNumber || !message) {
    return {
      ok: false,
      message: copy.required
    };
  }

  if (!isValidEmail(email)) {
    return {
      ok: false,
      message: copy.invalidEmail
    };
  }

  try {
    const requestHeaders = await headers();
    const ipAddress = getClientIp(requestHeaders);
    const userAgent = getUserAgent(requestHeaders);

    const contactMessage = await prisma.contactMessage.create({
      data: {
        name,
        companyName: companyName || null,
        email,
        phone: phone || null,
        phoneCountryCode: phoneNumber ? phoneCountryCode : null,
        phoneCountryName: phoneNumber ? phoneCountryName : null,
        phoneNumber: phoneNumber || null,
        subject: subject || null,
        message,
        status: "new",
        ipAddress: ipAddress === "unknown" ? null : ipAddress,
        userAgent,
        adminNote: null
      }
    });

    const contactAdminUrl = adminUrl(`/admin/contact/${contactMessage.id}`);
    const adminEmail = adminContactMessageEmail({
      siteName: "B2C Store",
      name,
      companyName,
      email,
      phone,
      subject,
      message,
      adminUrl: contactAdminUrl
    });

    await notifyAdmin("new_contact_message", {
      subject: adminEmail.subject,
      text: [
        "📩 收到新留言",
        "",
        `姓名：${name}`,
        companyName ? `公司：${companyName}` : "",
        `郵箱：${email}`,
        phone ? `電話：${phone}` : "",
        subject ? `主題：${subject}` : "",
        "",
        "留言：",
        message,
        "",
        `後台查看：${contactAdminUrl}`
      ]
        .filter(Boolean)
        .join("\n"),
      html: adminEmail.html
    });

    revalidatePath("/admin/contact");

    return {
      ok: true,
      message: getSuccessMessage(settings.successMessage, copy)
    };
  } catch (error) {
    console.error("Failed to save contact message", error);

    return {
      ok: false,
      message: copy.submitFailed
    };
  }
}

export async function updateContactMessage(formData: FormData) {
  await requireSuperAdmin("/admin/contact");

  const id = readString(formData.get("id"));
  const status = normalizeContactStatus(readString(formData.get("status")));
  const adminNote = readString(formData.get("adminNote"));

  if (!id) {
    return {
      ok: false
    };
  }

  if (!contactMessageStatuses.includes(status)) {
    return {
      ok: false
    };
  }

  const beforeMessage = await prisma.contactMessage.findUnique({
    where: { id },
    select: {
      id: true,
      email: true,
      name: true,
      subject: true,
      status: true,
      adminNote: true
    }
  });

  await prisma.contactMessage.update({
    where: {
      id
    },
    data: {
      status,
      adminNote: adminNote || null
    }
  });

  await writeAuditLog({
    action: "update_contact_message_status",
    entityType: "contact_message",
    entityId: id,
    entityLabel: beforeMessage?.email ?? beforeMessage?.subject,
    before: beforeMessage,
    after: {
      status,
      adminNote
    }
  });

  revalidatePath("/admin/contact");
  revalidatePath(`/admin/contact/${id}`);

  return {
    ok: true
  };
}

export async function bulkUpdateContactMessages(formData: FormData) {
  await requireSuperAdmin("/admin/contact");

  const action = readString(formData.get("action"));
  const ids = formData
    .getAll("ids")
    .map((value) => String(value).trim())
    .filter(Boolean);

  if (!ids.length) {
    return {
      ok: false,
      message: "請先選擇至少一條留言。"
    };
  }

  if (action === "delete") {
    const messages = await prisma.contactMessage.findMany({
      where: { id: { in: ids } },
      select: { id: true, email: true, status: true }
    });

    await prisma.contactMessage.deleteMany({
      where: {
        id: {
          in: ids
        }
      }
    });

    await writeAuditLog({
      action: "delete_contact_message",
      entityType: "contact_message",
      metadata: {
        count: ids.length,
        ids,
        messages
      },
      after: { deleted: true }
    });
  } else {
    const nextStatus =
      action === "read"
        ? "read"
        : action === "replied"
          ? "replied"
          : action === "archived"
            ? "archived"
            : null;

    if (!nextStatus) {
      return {
        ok: false,
        message: "不支援的批量操作。"
      };
    }

    await prisma.contactMessage.updateMany({
      where: {
        id: {
          in: ids
        }
      },
      data: {
        status: nextStatus
      }
    });

    await writeAuditLog({
      action: "bulk_update_contact_messages",
      entityType: "contact_message",
      metadata: {
        count: ids.length,
        ids,
        status: nextStatus
      }
    });
  }

  revalidatePath("/admin/contact");

  return {
    ok: true
  };
}

export async function deleteContactMessage(formData: FormData) {
  await requireSuperAdmin("/admin/contact");

  const id = readString(formData.get("id"));
  if (!id) {
    return {
      ok: false
    };
  }

  const message = await prisma.contactMessage.delete({
    where: {
      id
    }
  });

  await writeAuditLog({
    action: "delete_contact_message",
    entityType: "contact_message",
    entityId: id,
    entityLabel: message.email,
    before: {
      email: message.email,
      name: message.name,
      subject: message.subject,
      status: message.status
    },
    after: { deleted: true }
  });

  revalidatePath("/admin/contact");
  revalidatePath(`/admin/contact/${id}`);

  return {
    ok: true
  };
}
