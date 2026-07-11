"use server";

import { revalidatePath } from "next/cache";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { normalizeCustomerEmail } from "@/lib/admin/customers";
import { prisma } from "@/lib/prisma";

const maxCustomerNoteLength = 5000;

function readString(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function readNoteContent(value: FormDataEntryValue | null) {
  return readString(value).slice(0, maxCustomerNoteLength + 1);
}

function actorFromSession(session: Awaited<ReturnType<typeof requireSuperAdmin>>) {
  return {
    actorUserId: session.user?.id || null,
    actorName: session.user?.name || "管理员",
    actorEmail: session.user?.email || null
  };
}

function customerDetailPath(customerEmail: string) {
  return `/admin/customers/${encodeURIComponent(customerEmail)}`;
}

function revalidateCustomerPaths(customerEmail: string) {
  revalidatePath("/admin/customers");
  revalidatePath(customerDetailPath(customerEmail));
}

function validateCustomerNoteInput(customerEmail: string, content?: string) {
  if (!customerEmail) {
    return "客户邮箱无效。";
  }

  if (content !== undefined && !content) {
    return "请填写客户内部备注。";
  }

  if (content !== undefined && content.length > maxCustomerNoteLength) {
    return `客户内部备注不能超过 ${maxCustomerNoteLength} 字。`;
  }

  return null;
}

export async function addCustomerAdminNoteAction(formData: FormData) {
  const session = await requireSuperAdmin("/admin/customers");
  const customerEmail = normalizeCustomerEmail(readString(formData.get("customerEmail")));
  const content = readNoteContent(formData.get("content"));
  const validationError = validateCustomerNoteInput(customerEmail, content);

  if (validationError) {
    return { ok: false, message: validationError };
  }

  const actor = actorFromSession(session);
  const note = await prisma.customerAdminNote.create({
    data: {
      customerEmail,
      content,
      ...actor
    },
    select: {
      id: true,
      customerEmail: true,
      content: true,
      actorUserId: true,
      actorName: true,
      actorEmail: true,
      createdAt: true,
      updatedAt: true
    }
  });

  await writeAuditLog({
    action: "create_customer_admin_note",
    entityType: "customer_admin_note",
    entityId: note.id,
    entityLabel: customerEmail,
    after: {
      customerEmail,
      contentLength: content.length
    }
  });

  revalidateCustomerPaths(customerEmail);

  return {
    ok: true,
    message: "客户内部备注已添加。",
    note
  };
}

export async function updateCustomerAdminNoteAction(formData: FormData) {
  const session = await requireSuperAdmin("/admin/customers");
  const noteId = readString(formData.get("noteId"));
  const customerEmail = normalizeCustomerEmail(readString(formData.get("customerEmail")));
  const content = readNoteContent(formData.get("content"));
  const validationError = validateCustomerNoteInput(customerEmail, content);

  if (!noteId) {
    return { ok: false, message: "客户内部备注不存在。" };
  }

  if (validationError) {
    return { ok: false, message: validationError };
  }

  const beforeNote = await prisma.customerAdminNote.findFirst({
    where: {
      id: noteId,
      customerEmail,
      deletedAt: null
    },
    select: {
      id: true,
      customerEmail: true,
      content: true,
      actorUserId: true,
      actorName: true,
      actorEmail: true,
      createdAt: true,
      updatedAt: true
    }
  });

  if (!beforeNote) {
    return { ok: false, message: "客户内部备注不存在或已删除。" };
  }

  if (beforeNote.content.trim() === content) {
    return {
      ok: true,
      message: "客户内部备注没有变化。",
      note: beforeNote
    };
  }

  const actor = actorFromSession(session);
  const note = await prisma.customerAdminNote.update({
    where: { id: noteId },
    data: {
      content,
      ...actor
    },
    select: {
      id: true,
      customerEmail: true,
      content: true,
      actorUserId: true,
      actorName: true,
      actorEmail: true,
      createdAt: true,
      updatedAt: true
    }
  });

  await writeAuditLog({
    action: "update_customer_admin_note",
    entityType: "customer_admin_note",
    entityId: note.id,
    entityLabel: customerEmail,
    before: {
      contentLength: beforeNote.content.length
    },
    after: {
      contentLength: content.length,
      updatedAt: note.updatedAt
    }
  });

  revalidateCustomerPaths(customerEmail);

  return {
    ok: true,
    message: "客户内部备注已更新。",
    note
  };
}

export async function deleteCustomerAdminNoteAction(formData: FormData) {
  const session = await requireSuperAdmin("/admin/customers");
  const noteId = readString(formData.get("noteId"));
  const customerEmail = normalizeCustomerEmail(readString(formData.get("customerEmail")));
  const validationError = validateCustomerNoteInput(customerEmail);

  if (!noteId) {
    return { ok: false, message: "客户内部备注不存在。" };
  }

  if (validationError) {
    return { ok: false, message: validationError };
  }

  const beforeNote = await prisma.customerAdminNote.findFirst({
    where: {
      id: noteId,
      customerEmail,
      deletedAt: null
    },
    select: {
      id: true,
      customerEmail: true,
      content: true,
      deletedAt: true
    }
  });

  if (!beforeNote) {
    return { ok: false, message: "客户内部备注不存在或已删除。" };
  }

  const deletedAt = new Date();
  await prisma.customerAdminNote.update({
    where: { id: noteId },
    data: {
      deletedAt,
      ...actorFromSession(session)
    }
  });

  await writeAuditLog({
    action: "soft_delete_customer_admin_note",
    entityType: "customer_admin_note",
    entityId: beforeNote.id,
    entityLabel: customerEmail,
    before: {
      contentLength: beforeNote.content.length,
      deletedAt: beforeNote.deletedAt
    },
    after: {
      deletedAt
    }
  });

  revalidateCustomerPaths(customerEmail);

  return {
    ok: true,
    message: "客户内部备注已删除。"
  };
}
