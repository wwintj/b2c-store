"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { getClientIp, getUserAgent } from "@/lib/auth/request-info";
import { getCountryNameByCallingCode, sanitizeDialCode } from "@/lib/country-calling-codes";
import { notifyCustomer } from "@/lib/notifications";
import { sendConfiguredEmail } from "@/lib/notifications";
import { contactAutoReplyEmail } from "@/lib/notifications/email-templates";
import { sendLeadNotificationIfEnabled } from "@/lib/notifications/lead-notifications";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { safeGuestInquiryReturnTo } from "@/lib/admin/contact-messages-ui";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings/site-settings";
import {
  buildContactSourceMessage,
  buildProductInquiryMessage,
  readContactSourceContextFromFormData,
  readProductContextFromFormData
} from "@/lib/contact-product-context";
import {
  contactPriorityLabels,
  contactStatusLabels,
  contactCategoryLabels,
  contactMessageStatuses,
  normalizeContactCategory,
  normalizeContactPriority,
  normalizeContactStatus
} from "@/lib/contact";
import { validateContactPhone } from "@/lib/contact-phone-validation";
import { getContactSettings, getLocalizedContactPageSettings } from "@/lib/settings/contact-settings";
import { getNotificationSettings } from "@/lib/settings/notification-settings";
import type { Locale } from "@/i18n/routing";
import { localePathFor } from "@/i18n/locale-detection";

const defaultSuccessMessage = "您的留言已提交，我们会尽快联系您。";

type ContactActionCopy = {
  formDisabled: string;
  required: string;
  invalidEmail: string;
  invalidChinaPhone: string;
  submitFailed: string;
  successDefault: string;
};

function readString(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function readLimitedText(value: FormDataEntryValue | null, maxLength = 5000) {
  return readString(value).slice(0, maxLength);
}

function activityValueSummary(value: string | null | undefined, maxLength = 180) {
  const text = value?.trim() || "";
  return text.length > maxLength ? `${text.slice(0, maxLength)}...` : text || null;
}

function activityActorData(session: Awaited<ReturnType<typeof requireSuperAdmin>>) {
  return {
    actorUserId: session.user?.id || null,
    actorName: session.user?.name || "管理员",
    actorEmail: session.user?.email || null
  };
}

function statusActivityData({
  contactMessageId,
  fromStatus,
  toStatus,
  actor
}: {
  contactMessageId: string;
  fromStatus: string;
  toStatus: string;
  actor: ReturnType<typeof activityActorData>;
}) {
  if (fromStatus === toStatus) return null;
  const fromLabel = contactStatusLabels[normalizeContactStatus(fromStatus)];
  const toLabel = contactStatusLabels[normalizeContactStatus(toStatus)];

  return {
    contactMessageId,
    type: "status_changed",
    title: "状态已更新",
    description: `状态从“${fromLabel}”改为“${toLabel}”`,
    fromValue: fromStatus,
    toValue: toStatus,
    ...actor
  };
}

function priorityActivityData({
  contactMessageId,
  fromPriority,
  toPriority,
  actor
}: {
  contactMessageId: string;
  fromPriority: string | null;
  toPriority: string;
  actor: ReturnType<typeof activityActorData>;
}) {
  if ((fromPriority || "normal") === toPriority) return null;
  const fromLabel = contactPriorityLabels[normalizeContactPriority(fromPriority)];
  const toLabel = contactPriorityLabels[normalizeContactPriority(toPriority)];

  return {
    contactMessageId,
    type: "priority_changed",
    title: "优先级已更新",
    description: `优先级从“${fromLabel}”改为“${toLabel}”`,
    fromValue: fromPriority || "normal",
    toValue: toPriority,
    ...actor
  };
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function sanitizeEmailSubject(value: string) {
  return value.replace(/[\r\n]+/g, " ").trim().slice(0, 180);
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function contactReplyEmail({
  customerName,
  body,
  messageId,
  siteName
}: {
  customerName: string;
  body: string;
  messageId: string;
  siteName: string;
}) {
  const greeting = customerName ? `Hello ${customerName},` : "Hello,";
  const footer = [
    "---",
    `This message is a reply to your contact request on ${siteName}.`,
    `Original message reference: #${messageId.slice(0, 8)}`
  ].join("\n");
  const text = [greeting, "", body, "", footer].join("\n");
  const html = [
    `<p>${escapeHtml(greeting)}</p>`,
    `<div style="white-space:pre-wrap">${escapeHtml(body)}</div>`,
    "<hr />",
    `<p style="color:#64748b;font-size:13px">${escapeHtml(footer).replaceAll("\n", "<br />")}</p>`
  ].join("");

  return { text, html };
}

function contactReplyErrorMessage(error: string | undefined) {
  if (error === "email_disabled" || error === "smtp_not_configured" || error === "gmail_not_configured") {
    return "邮件发送未配置，请先到通知设置中配置 SMTP 或 Gmail。";
  }

  if (error?.startsWith("gmail_")) {
    return "Gmail 发送失败，请检查通知设置。";
  }

  return "邮件发送失败，请稍后再试。";
}

function isEmailDeliveryConfigured(settings: Awaited<ReturnType<typeof getNotificationSettings>>) {
  if (!settings.emailEnabled || settings.emailProvider === "disabled") return false;
  if (settings.emailProvider === "gmail_api") {
    return Boolean(
      settings.gmailClientId &&
      settings.gmailClientSecret &&
      settings.gmailRefreshToken &&
      settings.gmailSenderEmail
    );
  }
  return Boolean(settings.smtpHost && settings.smtpPort && settings.smtpUser && settings.smtpPassword);
}

function guestInquiryReturnToFrom(formData: FormData) {
  return safeGuestInquiryReturnTo(formData.get("returnTo"));
}

function customerDisplayName(user: { name?: string | null; email?: string | null }) {
  return user.name || user.email?.split("@")[0] || "Customer";
}

function readLocale(formData: FormData): Locale {
  const locale = readString(formData.get("locale"));
  return locale === "en" || locale === "es" || locale === "fr" || locale === "ru" || locale === "ar"
    ? locale
    : "zh";
}

async function sendContactChangeNotifications({
  id,
  name,
  email,
  subject,
  message,
  fromStatus,
  toStatus,
  fromPriority,
  toPriority,
  actorName
}: {
  id: string;
  name?: string | null;
  email?: string | null;
  subject?: string | null;
  message?: string | null;
  fromStatus?: string | null;
  toStatus?: string | null;
  fromPriority?: string | null;
  toPriority?: string | null;
  actorName?: string | null;
}) {
  let statusNotificationHandled = false;

  if (fromStatus && toStatus && fromStatus !== toStatus) {
    if (toStatus === "spam") {
      const markedSpamResult = await sendLeadNotificationIfEnabled("marked_spam", {
        id,
        name,
        email,
        subject,
        message,
        fromStatus,
        toStatus,
        actorName
      });

      if (markedSpamResult.reason !== "event_disabled") {
        statusNotificationHandled = true;
      }
    }

    if (!statusNotificationHandled) {
      await sendLeadNotificationIfEnabled("status_changed", {
        id,
        name,
        email,
        subject,
        message,
        fromStatus,
        toStatus,
        actorName
      });
    }
  }

  if (!toPriority || (fromPriority || "normal") === toPriority) {
    return;
  }

  if (toPriority === "high") {
    const highPriorityResult = await sendLeadNotificationIfEnabled("high_priority", {
      id,
      name,
      email,
      subject,
      message,
      fromPriority,
      toPriority,
      actorName
    });

    if (highPriorityResult.reason !== "event_disabled") {
      return;
    }
  }

  await sendLeadNotificationIfEnabled("priority_changed", {
    id,
    name,
    email,
    subject,
    message,
    fromPriority,
    toPriority,
    actorName
  });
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
  const pageCopy = getLocalizedContactPageSettings(settings, locale);

  if (!settings.page.enabled || !settings.page.formEnabled) {
    return {
      ok: false,
      message: copy.formDisabled
    };
  }

  const honeypot = readString(formData.get("website"));
  if (honeypot) {
    return {
      ok: true,
      message: getSuccessMessage(pageCopy.successMessage, copy)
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
  const category = normalizeContactCategory(readString(formData.get("category")));
  const subject = readString(formData.get("subject"));
  const message = readString(formData.get("message"));
  const productContext = readProductContextFromFormData(formData);
  const sourceContext = readContactSourceContextFromFormData(
    formData,
    locale,
    localePathFor("/contact-us", locale)
  );
  const storedMessage = productContext
    ? buildProductInquiryMessage(message, productContext)
    : buildContactSourceMessage(message, sourceContext);

  if (
    !name ||
    !email ||
    !message ||
    (settings.page.fields.requireCompanyName && !companyName) ||
    (settings.page.fields.requirePhone && (!phoneCountryCode || !phoneNumber)) ||
    (settings.page.fields.requireSubject && !subject)
  ) {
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

  if (
    settings.page.fields.showPhone &&
    phoneNumber &&
    !validateContactPhone({
      countryCode: phoneCountryCode,
      countryName: phoneCountryName,
      phoneNumber
    })
  ) {
    return {
      ok: false,
      message: copy.invalidChinaPhone
    };
  }

  try {
    const requestHeaders = await headers();
    const ipAddress = getClientIp(requestHeaders);
    const userAgent = getUserAgent(requestHeaders);

    const contactMessage = await prisma.contactMessage.create({
      data: {
        // Public Contact Us and product inquiry submissions are classified by entry point.
        // They stay in the guest inquiry workspace even when the visitor is signed in.
        userId: null,
        name,
        companyName: companyName || null,
        email,
        phone: phone || null,
        phoneCountryCode: phoneNumber ? phoneCountryCode : null,
        phoneCountryName: phoneNumber ? phoneCountryName : null,
        phoneNumber: phoneNumber || null,
        category,
        priority: "normal",
        subject: subject || null,
        message: storedMessage,
        status: "new",
        ipAddress: ipAddress === "unknown" ? null : ipAddress,
        userAgent,
        adminNote: null
      }
    });

    await sendLeadNotificationIfEnabled("new_message", {
      id: contactMessage.id,
      name,
      companyName,
      email,
      phone,
      subject,
      message: storedMessage
    });

    const autoReplyEmail = contactAutoReplyEmail({
      siteName: (await getSiteSettings()).frontendSiteName,
      locale,
      name
    });

    await notifyCustomer("new_contact_message", {
      to: email,
      subject: autoReplyEmail.subject,
      text: autoReplyEmail.text,
      html: autoReplyEmail.html
    });

    revalidatePath("/admin/contact/messages");

    return {
      ok: true,
      message: getSuccessMessage(pageCopy.successMessage, copy)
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
  const session = await requireSuperAdmin(guestInquiryReturnToFrom(formData));
  const actor = activityActorData(session);

  const id = readString(formData.get("id"));
  const status = normalizeContactStatus(readString(formData.get("status")));
  const category = normalizeContactCategory(readString(formData.get("category")));
  const priority = normalizeContactPriority(readString(formData.get("priority")));
  const adminNote = readString(formData.get("adminNote")).slice(0, 10000);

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

  const beforeMessage = await prisma.contactMessage.findFirst({
    where: { id, userId: null },
    select: {
      id: true,
      email: true,
      name: true,
      subject: true,
      message: true,
      status: true,
      category: true,
      priority: true,
      adminNote: true
    }
  });

  if (!beforeMessage) {
    return {
      ok: false
    };
  }

  const activityData = [
    statusActivityData({
      contactMessageId: id,
      fromStatus: beforeMessage.status,
      toStatus: status,
      actor
    }),
    priorityActivityData({
      contactMessageId: id,
      fromPriority: beforeMessage.priority,
      toPriority: priority,
      actor
    })
  ].filter((activity): activity is NonNullable<typeof activity> => Boolean(activity));

  await prisma.$transaction(async (tx) => {
    await tx.contactMessage.update({
      where: {
        id
      },
      data: {
        status,
        category,
        priority,
        handledAt: status === "new" || status === "read" ? null : new Date(),
        handledById: status === "new" || status === "read" ? null : session.user.id,
        adminNote: adminNote || null
      }
    });

    if (activityData.length) {
      await tx.contactMessageActivity.createMany({
        data: activityData
      });
    }
  });

  const auditBase = {
    entityType: "contact_message",
    entityId: id,
    entityLabel: beforeMessage.email ?? beforeMessage.subject,
    before: beforeMessage,
    after: {
      status,
      category,
      priority,
      adminNote
    }
  };

  const auditActions: string[] = [];
  if (beforeMessage.status !== status) auditActions.push("update_contact_message_status");
  if (beforeMessage.category !== category) auditActions.push("update_contact_message_category");
  if (beforeMessage.priority !== priority) auditActions.push("update_contact_message_priority");
  if ((beforeMessage.adminNote ?? "") !== adminNote) {
    auditActions.push("update_contact_message_internal_note");
  }

  await Promise.all(
    (auditActions.length ? auditActions : ["update_contact_message_status"]).map((action) =>
      writeAuditLog({
        ...auditBase,
        action
      })
    )
  );

  await sendContactChangeNotifications({
    id,
    name: beforeMessage.name,
    email: beforeMessage.email,
    subject: beforeMessage.subject,
    message: beforeMessage.message,
    fromStatus: beforeMessage.status,
    toStatus: status,
    fromPriority: beforeMessage.priority,
    toPriority: priority,
    actorName: actor.actorName
  });

  revalidatePath("/admin/contact/messages");
  revalidatePath(`/admin/contact/messages/${id}`);
  revalidatePath(`/admin/contact/${id}`);
  revalidatePath("/admin/customers/tickets");
  revalidatePath(`/admin/customers/tickets/${id}`);
  revalidatePath("/admin");

  return {
    ok: true
  };
}

export async function updateContactMessageLeadFields(formData: FormData) {
  const session = await requireSuperAdmin(guestInquiryReturnToFrom(formData));
  const actor = activityActorData(session);

  const id = readString(formData.get("id"));
  const statusInput = readString(formData.get("status"));
  const priorityInput = readString(formData.get("priority"));
  const adminNoteInput = formData.get("adminNote");
  const status = statusInput ? normalizeContactStatus(statusInput) : null;
  const priority = priorityInput ? normalizeContactPriority(priorityInput) : null;
  const adminNote = adminNoteInput === null ? undefined : readString(adminNoteInput).slice(0, 10000);

  if (!id) {
    return { ok: false, message: "询盘不存在。" };
  }

  if (!status && !priority && adminNote === undefined) {
    return { ok: false, message: "没有需要更新的内容。" };
  }

  const beforeMessage = await prisma.contactMessage.findFirst({
    where: { id, userId: null },
    select: {
      id: true,
      email: true,
      name: true,
      subject: true,
      message: true,
      status: true,
      priority: true,
      adminNote: true
    }
  });

  if (!beforeMessage) {
    return { ok: false, message: "询盘不存在。" };
  }

  const data: {
    status?: string;
    priority?: string;
    adminNote?: string | null;
    handledAt?: Date | null;
    handledById?: string | null;
  } = {};

  if (status) {
    data.status = status;
    data.handledAt = status === "new" || status === "read" ? null : new Date();
    data.handledById = status === "new" || status === "read" ? null : session.user.id;
  }
  if (priority) data.priority = priority;
  if (adminNote !== undefined) data.adminNote = adminNote || null;

  const activityData = [
    status
      ? statusActivityData({
          contactMessageId: id,
          fromStatus: beforeMessage.status,
          toStatus: status,
          actor
        })
      : null,
    priority
      ? priorityActivityData({
          contactMessageId: id,
          fromPriority: beforeMessage.priority,
          toPriority: priority,
          actor
        })
      : null
  ].filter((activity): activity is NonNullable<typeof activity> => Boolean(activity));

  await prisma.$transaction(async (tx) => {
    await tx.contactMessage.update({
      where: { id },
      data
    });

    if (activityData.length) {
      await tx.contactMessageActivity.createMany({
        data: activityData
      });
    }
  });

  const auditActions: string[] = [];
  if (status && beforeMessage.status !== status) auditActions.push("update_contact_message_status");
  if (priority && beforeMessage.priority !== priority) auditActions.push("update_contact_message_priority");
  if (adminNote !== undefined && (beforeMessage.adminNote ?? "") !== adminNote) {
    auditActions.push("update_contact_message_internal_note");
  }

  await Promise.all(
    (auditActions.length ? auditActions : ["update_contact_message_status"]).map((action) =>
      writeAuditLog({
        action,
        entityType: "contact_message",
        entityId: id,
        entityLabel: beforeMessage.email || beforeMessage.subject,
        before: beforeMessage,
        after: {
          status,
          priority,
          hasAdminNote: adminNote !== undefined ? Boolean(adminNote) : undefined
        }
      })
    )
  );

  await sendContactChangeNotifications({
    id,
    name: beforeMessage.name,
    email: beforeMessage.email,
    subject: beforeMessage.subject,
    message: beforeMessage.message,
    fromStatus: beforeMessage.status,
    toStatus: status || beforeMessage.status,
    fromPriority: beforeMessage.priority,
    toPriority: priority || beforeMessage.priority || "normal",
    actorName: actor.actorName
  });

  revalidatePath("/admin/contact/messages");
  revalidatePath(`/admin/contact/messages/${id}`);
  revalidatePath(`/admin/contact/${id}`);
  revalidatePath("/admin/customers/tickets");
  revalidatePath(`/admin/customers/tickets/${id}`);
  revalidatePath("/admin");

  return {
    ok: true,
    message: adminNote !== undefined ? "内部备注已保存。" : priority ? "优先级已更新。" : "状态已更新。"
  };
}

function revalidateContactMessageAdminPaths(contactMessageId: string) {
  revalidatePath("/admin/contact/messages");
  revalidatePath(`/admin/contact/messages/${contactMessageId}`);
  revalidatePath(`/admin/contact/${contactMessageId}`);
  revalidatePath("/admin");
}

export async function createContactMessageFollowUpNote(formData: FormData) {
  const session = await requireSuperAdmin(guestInquiryReturnToFrom(formData));
  const actor = activityActorData(session);

  const contactMessageId = readString(formData.get("contactMessageId"));
  const content = readLimitedText(formData.get("content"));

  if (!contactMessageId) {
    return { ok: false, message: "询盘不存在。" };
  }

  if (!content) {
    return { ok: false, message: "请填写跟进记录内容。" };
  }

  const contactMessage = await prisma.contactMessage.findFirst({
    where: { id: contactMessageId, userId: null },
    select: { id: true, email: true, name: true, subject: true, message: true }
  });

  if (!contactMessage) {
    return { ok: false, message: "询盘不存在。" };
  }

  const note = await prisma.$transaction(async (tx) => {
    const createdNote = await tx.contactMessageFollowUpNote.create({
      data: {
        contactMessageId,
        content
      },
      select: {
        id: true,
        contactMessageId: true,
        content: true,
        createdAt: true,
        updatedAt: true
      }
    });

    await tx.contactMessageActivity.create({
      data: {
        contactMessageId,
        type: "follow_up_note_created",
        title: "跟进记录已添加",
        description: "添加了一条手动跟进记录",
        toValue: activityValueSummary(content),
        metadata: {
          noteId: createdNote.id,
          content
        },
        ...actor
      }
    });

    return createdNote;
  });

  await writeAuditLog({
    action: "create_contact_message_follow_up_note",
    entityType: "contact_message_follow_up_note",
    entityId: note.id,
    entityLabel: contactMessage.email || contactMessage.subject,
    after: {
      contactMessageId: note.contactMessageId,
      contentLength: note.content.length,
      createdAt: note.createdAt
    }
  });

  await sendLeadNotificationIfEnabled("follow_up_note_created", {
    id: contactMessageId,
    name: contactMessage.name,
    email: contactMessage.email,
    subject: contactMessage.subject,
    message: note.content,
    contextMessage: contactMessage.message,
    actorName: actor.actorName
  });

  revalidateContactMessageAdminPaths(contactMessageId);

  return {
    ok: true,
    message: "跟进记录已添加。",
    note
  };
}

export async function updateContactMessageFollowUpNote(formData: FormData) {
  const session = await requireSuperAdmin(guestInquiryReturnToFrom(formData));
  const actor = activityActorData(session);

  const noteId = readString(formData.get("noteId"));
  const content = readLimitedText(formData.get("content"));

  if (!noteId) {
    return { ok: false, message: "跟进记录不存在。" };
  }

  if (!content) {
    return { ok: false, message: "请填写跟进记录内容。" };
  }

  const beforeNote = await prisma.contactMessageFollowUpNote.findFirst({
    where: { id: noteId, deletedAt: null },
    select: {
      id: true,
      contactMessageId: true,
      content: true,
      createdAt: true,
      updatedAt: true,
      contactMessage: {
        select: { email: true, name: true, subject: true, message: true, userId: true }
      }
    }
  });

  if (!beforeNote || beforeNote.contactMessage.userId !== null) {
    return { ok: false, message: "跟进记录不存在或已删除。" };
  }

  if (beforeNote.content.trim() === content) {
    return {
      ok: true,
      message: "跟进记录没有变化。",
      note: {
        id: beforeNote.id,
        contactMessageId: beforeNote.contactMessageId,
        content: beforeNote.content,
        createdAt: beforeNote.createdAt,
        updatedAt: beforeNote.updatedAt
      }
    };
  }

  const updatedNote = await prisma.$transaction(async (tx) => {
    const note = await tx.contactMessageFollowUpNote.update({
      where: { id: noteId },
      data: { content },
      select: {
        id: true,
        contactMessageId: true,
        content: true,
        createdAt: true,
        updatedAt: true
      }
    });

    await tx.contactMessageActivity.create({
      data: {
        contactMessageId: beforeNote.contactMessageId,
        type: "follow_up_note_updated",
        title: "跟进记录已编辑",
        description: "跟进记录内容已更新",
        fromValue: activityValueSummary(beforeNote.content),
        toValue: activityValueSummary(content),
        metadata: {
          noteId,
          before: beforeNote.content,
          after: content
        },
        ...actor
      }
    });

    return note;
  });

  await writeAuditLog({
    action: "update_contact_message_follow_up_note",
    entityType: "contact_message_follow_up_note",
    entityId: updatedNote.id,
    entityLabel: beforeNote.contactMessage.email || beforeNote.contactMessage.subject,
    before: {
      contentLength: beforeNote.content.length
    },
    after: {
      contentLength: updatedNote.content.length,
      updatedAt: updatedNote.updatedAt
    }
  });

  await sendLeadNotificationIfEnabled("follow_up_note_updated", {
    id: updatedNote.contactMessageId,
    name: beforeNote.contactMessage.name,
    email: beforeNote.contactMessage.email,
    subject: beforeNote.contactMessage.subject,
    message: updatedNote.content,
    contextMessage: beforeNote.contactMessage.message,
    actorName: actor.actorName
  });

  revalidateContactMessageAdminPaths(updatedNote.contactMessageId);

  return {
    ok: true,
    message: "跟进记录已更新。",
    note: updatedNote
  };
}

export async function softDeleteContactMessageFollowUpNote(formData: FormData) {
  const session = await requireSuperAdmin(guestInquiryReturnToFrom(formData));
  const actor = activityActorData(session);

  const noteId = readString(formData.get("noteId"));

  if (!noteId) {
    return { ok: false, message: "跟进记录不存在。" };
  }

  const note = await prisma.contactMessageFollowUpNote.findUnique({
    where: { id: noteId },
    select: {
      id: true,
      contactMessageId: true,
      content: true,
      deletedAt: true,
      contactMessage: {
        select: { email: true, name: true, subject: true, message: true, userId: true }
      }
    }
  });

  if (!note || note.contactMessage.userId !== null) {
    return { ok: false, message: "跟进记录不存在。" };
  }

  if (!note.deletedAt) {
    await prisma.$transaction(async (tx) => {
      await tx.contactMessageFollowUpNote.update({
        where: { id: noteId },
        data: { deletedAt: new Date() }
      });

      await tx.contactMessageActivity.create({
        data: {
          contactMessageId: note.contactMessageId,
          type: "follow_up_note_deleted",
          title: "跟进记录已删除",
          description: "删除了一条手动跟进记录",
          fromValue: activityValueSummary(note.content),
          metadata: {
            noteId,
            deletedContent: note.content
          },
          ...actor
        }
      });
    });

    await writeAuditLog({
      action: "soft_delete_contact_message_follow_up_note",
      entityType: "contact_message_follow_up_note",
      entityId: note.id,
      entityLabel: note.contactMessage.email || note.contactMessage.subject,
      before: {
        contentLength: note.content.length,
        deletedAt: note.deletedAt
      },
      after: {
        deleted: true
      }
    });

    await sendLeadNotificationIfEnabled("follow_up_note_deleted", {
      id: note.contactMessageId,
      name: note.contactMessage.name,
      email: note.contactMessage.email,
      subject: note.contactMessage.subject,
      message: note.content,
      contextMessage: note.contactMessage.message,
      actorName: actor.actorName
    });
  }

  revalidateContactMessageAdminPaths(note.contactMessageId);

  return {
    ok: true,
    message: "跟进记录已删除。",
    noteId
  };
}

export async function replyContactMessage(formData: FormData) {
  const session = await requireSuperAdmin(guestInquiryReturnToFrom(formData));

  const id = readString(formData.get("id"));
  const subject = sanitizeEmailSubject(readString(formData.get("subject")));
  const body = readString(formData.get("body"));
  const nextStatus = normalizeContactStatus(readString(formData.get("nextStatus")) || "resolved");

  if (!id) {
    return { ok: false, message: "访客询盘不存在。" };
  }

  if (!body) {
    return { ok: false, message: "请填写回复内容。" };
  }

  if (body.length > 10000) {
    return { ok: false, message: "回复内容不能超过 10000 字。" };
  }

  if (nextStatus !== "in_progress" && nextStatus !== "resolved") {
    return { ok: false, message: "回复后状态不正确。" };
  }

  const message = await prisma.contactMessage.findFirst({
    where: { id, userId: null },
    select: {
      id: true,
      name: true,
      email: true,
      subject: true,
      status: true
    }
  });

  if (!message) {
    return { ok: false, message: "访客询盘不存在。" };
  }

  if (normalizeContactStatus(message.status) === "archived") {
    return { ok: false, message: "该询盘已关闭，请先恢复状态后再回复。" };
  }

  if (!subject) {
    return { ok: false, message: "请填写邮件主题。" };
  }

  if (!isValidEmail(message.email)) {
    return {
      ok: false,
      message: "访客邮箱无效，无法发送回复。请通过电话、WhatsApp 或其他方式联系，并在跟进记录中记录结果。"
    };
  }

  const settings = await getNotificationSettings();
  if (!isEmailDeliveryConfigured(settings)) {
    return {
      ok: false,
      message: "当前无法回复访客：请先在通知设置中配置 SMTP 或 Gmail。"
    };
  }

  const email = contactReplyEmail({
    customerName: message.name,
    body,
    messageId: message.id,
    siteName: (await getSiteSettings()).frontendSiteName
  });
  const sendResult = await sendConfiguredEmail(settings, {
    to: message.email,
    subject,
    text: email.text,
    html: email.html
  });

  if (!sendResult.ok) {
    await writeAuditLog({
      action: "reply_contact_message_delivery_failed",
      entityType: "contact_message",
      entityId: message.id,
      entityLabel: message.email,
      before: { status: message.status },
      metadata: {
        contactMessageId: message.id,
        toEmail: message.email,
        subject,
        deliveryError: sendResult.error || "unknown"
      }
    });
    return {
      ok: false,
      message: `${contactReplyErrorMessage(sendResult.error)} 询盘状态和回复记录均未更改。`
    };
  }

  const sentAt = new Date();
  const replyActor = activityActorData(session);
  const replyStatusActivity = statusActivityData({
    contactMessageId: message.id,
    fromStatus: message.status,
    toStatus: nextStatus,
    actor: replyActor
  });
  const { reply, updatedMessage } = await prisma.$transaction(async (tx) => {
    const createdReply = await tx.contactMessageReply.create({
      data: {
        contactMessageId: message.id,
        adminUserId: session.user.id ?? null,
        senderType: "admin",
        toUserId: null,
        toEmail: message.email,
        subject,
        body,
        isInternal: false,
        sentByEmail: true,
        emailSentAt: sentAt,
        readByAdminAt: sentAt,
        sentAt
      }
    });

    const nextMessage = await tx.contactMessage.update({
      where: { id: message.id },
      data: {
        status: nextStatus,
        handledAt: sentAt,
        handledById: session.user.id
      },
      select: {
        id: true,
        status: true,
        handledAt: true,
        handledById: true
      }
    });

    await tx.contactMessageActivity.create({
      data: {
        contactMessageId: message.id,
        type: "reply_sent",
        title: "回复邮件已发送",
        description: `已向 ${message.email} 发送回复邮件`,
        fromValue: message.status,
        toValue: nextStatus,
        ...replyActor
      }
    });

    if (replyStatusActivity) {
      await tx.contactMessageActivity.create({ data: replyStatusActivity });
    }

    return { reply: createdReply, updatedMessage: nextMessage };
  });

  await writeAuditLog({
    action: "admin_reply_contact_message",
    entityType: "contact_message",
    entityId: message.id,
    entityLabel: message.email,
    before: {
      status: message.status
    },
    after: {
      status: updatedMessage.status,
      handledAt: updatedMessage.handledAt,
      handledById: updatedMessage.handledById
    },
    metadata: {
      contactMessageId: message.id,
      replyId: reply.id,
      toEmail: message.email,
      subject,
      oldStatus: message.status,
      newStatus: nextStatus,
      sentByEmail: true
    }
  });

  revalidatePath("/admin/contact/messages");
  revalidatePath(`/admin/contact/messages/${id}`);
  revalidatePath("/admin/customers/tickets");
  revalidatePath(`/admin/customers/tickets/${id}`);
  revalidatePath("/admin");

  return {
    ok: true,
    message: "回复已通过邮件发送并保存。"
  };
}

export async function createContactTicket(formData: FormData) {
  const session = await auth();

  if (!session?.user?.id || !session.user.email) {
    return {
      ok: false,
      message: "请先登录后再提交消息。"
    };
  }

  const subject = sanitizeEmailSubject(readString(formData.get("subject")));
  const category = normalizeContactCategory(readString(formData.get("category")));
  const message = readString(formData.get("message"));

  if (!subject || !message) {
    return {
      ok: false,
      message: "请填写主题和消息内容。"
    };
  }

  if (message.length > 10000) {
    return {
      ok: false,
      message: "消息内容不能超过 10000 字。"
    };
  }

  const created = await prisma.contactMessage.create({
    data: {
      userId: session.user.id,
      name: customerDisplayName(session.user),
      companyName: null,
      email: session.user.email,
      phone: null,
      phoneCountryCode: null,
      phoneCountryName: null,
      phoneNumber: null,
      category,
      priority: "normal",
      subject,
      message,
      status: "new",
      adminNote: null
    },
    select: {
      id: true,
      email: true,
      subject: true,
      status: true
    }
  });

  await writeAuditLog({
    action: "create_contact_ticket",
    entityType: "contact_message",
    entityId: created.id,
    entityLabel: created.email,
    after: {
      subject: created.subject,
      status: created.status,
      userId: session.user.id
    }
  });

  await sendLeadNotificationIfEnabled("new_message", {
    id: created.id,
    adminPath: `/admin/customers/tickets/${created.id}`,
    notificationKind: "customer_ticket",
    name: customerDisplayName(session.user),
    email: created.email,
    category: contactCategoryLabels[category],
    subject: created.subject,
    message
  });

  revalidatePath("/account/messages");
  revalidatePath("/[locale]/account/messages", "page");
  revalidatePath("/admin/customers/tickets");
  revalidatePath("/admin");

  return {
    ok: true,
    message: "消息已提交。",
    id: created.id
  };
}

export async function replyCustomerContactMessage(formData: FormData) {
  const session = await auth();

  if (!session?.user?.id || !session.user.email) {
    return {
      ok: false,
      message: "请先登录后再回复。"
    };
  }

  const id = readString(formData.get("id"));
  const body = readString(formData.get("body"));

  if (!id) {
    return {
      ok: false,
      message: "消息不存在。"
    };
  }

  if (!body) {
    return {
      ok: false,
      message: "请填写回复内容。"
    };
  }

  if (body.length > 10000) {
    return {
      ok: false,
      message: "回复内容不能超过 10000 字。"
    };
  }

  const message = await prisma.contactMessage.findFirst({
    where: {
      id,
      userId: session.user.id
    },
    select: {
      id: true,
      email: true,
      subject: true,
      status: true,
      userId: true
    }
  });

  if (!message) {
    return {
      ok: false,
      message: "消息不存在或无权回复。"
    };
  }

  if (["archived", "spam"].includes(normalizeContactStatus(message.status))) {
    return {
      ok: false,
      message: "此消息已归档，暂时不能回复。"
    };
  }

  const sentAt = new Date();
  const reply = await prisma.$transaction(async (tx) => {
    const createdReply = await tx.contactMessageReply.create({
      data: {
        contactMessageId: message.id,
        customerUserId: session.user.id,
        senderType: "customer",
        toEmail: message.email,
        subject: message.subject ? `Re: ${message.subject}` : "Customer reply",
        body,
        isInternal: false,
        sentByEmail: false,
        readByCustomerAt: sentAt,
        readByAdminAt: null,
        readAt: null,
        sentAt
      },
      select: { id: true }
    });
    const updated = await tx.contactMessage.updateMany({
      where: { id: message.id, userId: session.user.id },
      data: {
        status: "in_progress",
        handledAt: null,
        handledById: null
      }
    });
    if (updated.count !== 1) {
      throw new Error("Customer ticket scope changed while replying.");
    }
    await tx.contactMessageActivity.create({
      data: {
        contactMessageId: message.id,
        type: "customer_reply_sent",
        title: "客户已回复",
        description: "客户通过账户消息中心发送了回复",
        fromValue: message.status,
        toValue: "in_progress",
        actorUserId: session.user.id,
        actorName: customerDisplayName(session.user),
        actorEmail: session.user.email,
        metadata: { source: "account_messages" }
      }
    });
    return createdReply;
  });

  await writeAuditLog({
    action: "customer_reply_contact_message",
    entityType: "contact_message",
    entityId: message.id,
    entityLabel: message.email,
    before: {
      status: message.status
    },
    after: {
      status: "in_progress"
    },
    metadata: {
      replyId: reply.id,
      userId: session.user.id
    }
  });

  await sendLeadNotificationIfEnabled("new_message", {
    id: message.id,
    adminPath: `/admin/customers/tickets/${message.id}`,
    notificationKind: "customer_ticket_reply",
    name: customerDisplayName(session.user),
    email: session.user.email,
    subject: message.subject,
    message: body
  });

  revalidatePath("/account/messages");
  revalidatePath(`/account/messages/${id}`);
  revalidatePath("/[locale]/account/messages", "page");
  revalidatePath(`/[locale]/account/messages/${id}`, "page");
  revalidatePath("/admin/customers/tickets");
  revalidatePath(`/admin/customers/tickets/${id}`);
  revalidatePath("/admin");

  return {
    ok: true,
    message: "回复已发送。"
  };
}

export async function markCustomerTicketAdminRepliesRead(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) return;

  const id = readString(formData.get("id"));
  if (!id) return;

  const now = new Date();
  await prisma.contactMessageReply.updateMany({
    where: {
      contactMessageId: id,
      contactMessage: { userId: session.user.id },
      senderType: "admin",
      isInternal: false,
      readByCustomerAt: null
    },
    data: { readByCustomerAt: now, readAt: now }
  });
  revalidatePath("/account/messages");
  revalidatePath(`/account/messages/${id}`);
  revalidatePath("/[locale]/account/messages", "page");
  revalidatePath(`/[locale]/account/messages/${id}`, "page");
}

export async function bulkUpdateContactMessages(formData: FormData) {
  const session = await requireSuperAdmin(guestInquiryReturnToFrom(formData));
  const actor = activityActorData(session);

  const action = readString(formData.get("action"));
  const ids = formData
    .getAll("ids")
    .map((value) => String(value).trim())
    .filter(Boolean);

  if (!ids.length) {
    return {
      ok: false,
      message: "请先选择至少一条询盘。"
    };
  }

  if (action === "delete") {
    return {
      ok: false,
      message: "当前不支持永久删除访客询盘，请使用“已关闭”或“垃圾信息”状态。"
    };
  }

  const nextStatus =
    action === "read"
      ? "read"
      : action === "in_progress"
        ? "in_progress"
        : action === "resolved" || action === "replied"
          ? "resolved"
          : action === "archived"
            ? "archived"
            : action === "spam"
              ? "spam"
              : action === "new"
                ? "new"
                : null;

  if (!nextStatus) {
    return { ok: false, message: "不支持的批量操作。" };
  }

  const messages = await prisma.contactMessage.findMany({
    where: { id: { in: ids }, userId: null },
    select: {
      id: true,
      email: true,
      name: true,
      subject: true,
      message: true,
      status: true,
      priority: true
    }
  });

  if (!messages.length) {
    return { ok: false, message: "未找到可处理的访客询盘。" };
  }

  const scopedIds = messages.map((message) => message.id);
  const activityData = messages
    .map((message) => statusActivityData({
      contactMessageId: message.id,
      fromStatus: message.status,
      toStatus: nextStatus,
      actor
    }))
    .filter((activity): activity is NonNullable<typeof activity> => Boolean(activity));

  await prisma.$transaction(async (tx) => {
    await tx.contactMessage.updateMany({
      where: { id: { in: scopedIds }, userId: null },
      data: {
        status: nextStatus,
        ...(nextStatus === "new" || nextStatus === "read"
          ? { handledAt: null, handledById: null }
          : { handledAt: new Date(), handledById: session.user.id })
      }
    });
    if (activityData.length) await tx.contactMessageActivity.createMany({ data: activityData });
  });

  await writeAuditLog({
    action: "bulk_update_contact_messages",
    entityType: "contact_message",
    metadata: { count: scopedIds.length, ids: scopedIds, status: nextStatus }
  });

  const changedMessages = messages.filter((message) => message.status !== nextStatus);
  if (nextStatus === "spam" && changedMessages.length > 1) {
    const batchPayload = {
      adminPath: "/admin/contact/messages",
      toStatus: nextStatus,
      actorName: actor.actorName,
      batch: {
        count: changedMessages.length,
        samples: changedMessages.slice(0, 5).map((message) => ({
          name: message.name,
          email: message.email,
          fromStatus: message.status
        })),
        remainingCount: Math.max(changedMessages.length - 5, 0)
      }
    };
    const markedSpamResult = await sendLeadNotificationIfEnabled("marked_spam", batchPayload);
    if (markedSpamResult.reason === "event_disabled") {
      await sendLeadNotificationIfEnabled("status_changed", batchPayload);
    }
  } else {
    await Promise.all(changedMessages.map((message) => sendContactChangeNotifications({
      id: message.id,
      name: message.name,
      email: message.email,
      subject: message.subject,
      message: message.message,
      fromStatus: message.status,
      toStatus: nextStatus,
      fromPriority: message.priority,
      toPriority: message.priority,
      actorName: actor.actorName
    })));
  }

  revalidatePath("/admin/contact/messages");
  revalidatePath("/admin");

  return {
    ok: true,
    message: `已更新 ${scopedIds.length} 条访客询盘。`
  };
}

export async function markGuestInquiryRepliesRead(formData: FormData) {
  await requireSuperAdmin(guestInquiryReturnToFrom(formData));
  const id = readString(formData.get("id"));
  if (!id) return { ok: false };

  const message = await prisma.contactMessage.findFirst({
    where: { id, userId: null },
    select: { id: true }
  });
  if (!message) return { ok: false };

  await prisma.contactMessageReply.updateMany({
    where: {
      contactMessageId: id,
      senderType: "customer",
      readByAdminAt: null
    },
    data: { readByAdminAt: new Date() }
  });

  revalidateContactMessageAdminPaths(id);
  return { ok: true };
}
