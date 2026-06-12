"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { getClientIp, getUserAgent } from "@/lib/auth/request-info";
import {
  getCountryNameByCallingCode,
  sanitizeDialCode
} from "@/lib/country-calling-codes";
import { sendMail } from "@/lib/mail-adapter";
import { getMailConfig } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import {
  contactMessageStatuses,
  normalizeContactStatus
} from "@/lib/contact";
import { getContactSettings } from "@/lib/settings/contact-settings";

function readString(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

async function maybeSendContactNotification({
  recipientEmail,
  name,
  companyName,
  email,
  phone,
  subject,
  message
}: {
  recipientEmail: string;
  name: string;
  companyName: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
}) {
  const mailConfig = getMailConfig();

  if (!mailConfig.user || !mailConfig.from || !process.env.GMAIL_APP_PASSWORD) {
    return { queued: false, reason: "missing_mail_env" as const };
  }

  try {
    await sendMail({
      to: recipientEmail,
      subject: subject ? `新聯絡留言：${subject}` : "新聯絡留言通知",
      text: [
        `姓名：${name}`,
        companyName ? `公司名稱：${companyName}` : "",
        `電子郵件：${email}`,
        phone ? `電話：${phone}` : "",
        subject ? `主題：${subject}` : "",
        "",
        "留言內容：",
        message
      ]
        .filter(Boolean)
        .join("\n")
    });

    return { queued: true as const };
  } catch (error) {
    console.error("Failed to send contact notification", error);
    return { queued: false, reason: "send_failed" as const };
  }
}

export async function submitContactMessage(formData: FormData) {
  const settings = await getContactSettings();

  if (!settings.formEnabled) {
    return {
      ok: false,
      message: "目前暫未開放線上留言，請使用頁面上的聯絡方式與我們聯繫。"
    };
  }

  const honeypot = readString(formData.get("website"));
  if (honeypot) {
    return {
      ok: true,
      message: settings.successMessage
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
      message: "請填寫姓名、電子郵件、電話號碼與留言內容。"
    };
  }

  if (!isValidEmail(email)) {
    return {
      ok: false,
      message: "請輸入有效的電子郵件地址。"
    };
  }

  try {
    const requestHeaders = await headers();
    const ipAddress = getClientIp(requestHeaders);
    const userAgent = getUserAgent(requestHeaders);

    await prisma.contactMessage.create({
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

    if (settings.notificationEnabled && settings.recipientEmail) {
      await maybeSendContactNotification({
        recipientEmail: settings.recipientEmail,
        name,
        companyName,
        email,
        phone,
        subject,
        message
      });
    }

    revalidatePath("/admin/contact");

    return {
      ok: true,
      message: settings.successMessage
    };
  } catch (error) {
    console.error("Failed to save contact message", error);

    return {
      ok: false,
      message: "提交失敗，請稍後再試，或直接使用頁面上的聯絡方式與我們聯繫。"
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

  await prisma.contactMessage.update({
    where: {
      id
    },
    data: {
      status,
      adminNote: adminNote || null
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
    await prisma.contactMessage.deleteMany({
      where: {
        id: {
          in: ids
        }
      }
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

  await prisma.contactMessage.delete({
    where: {
      id
    }
  });

  revalidatePath("/admin/contact");
  revalidatePath(`/admin/contact/${id}`);

  return {
    ok: true
  };
}
