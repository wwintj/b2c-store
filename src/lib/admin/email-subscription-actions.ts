"use server";

import { revalidatePath } from "next/cache";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";

export async function setEmailSubscriberStatus(formData: FormData) {
  await requireSuperAdmin("/admin/marketing/email-subscription");
  const id = String(formData.get("id") ?? "").trim();
  const nextStatus = String(formData.get("status") ?? "");
  if (!id || !["confirmed", "unsubscribed"].includes(nextStatus)) return { ok: false, error: "invalid_request" } as const;
  const subscriber = await prisma.emailSubscriber.findUnique({ where: { id }, select: { id: true, email: true, status: true } });
  if (!subscriber) return { ok: false, error: "not_found" } as const;
  await prisma.emailSubscriber.update({
    where: { id },
    data: { status: nextStatus, confirmedAt: nextStatus === "confirmed" ? new Date() : undefined, unsubscribedAt: nextStatus === "unsubscribed" ? new Date() : null }
  });
  await writeAuditLog({ action: nextStatus === "confirmed" ? "restore_email_subscription" : "unsubscribe_email_subscriber", entityType: "email_subscriber", entityId: id, entityLabel: subscriber.email, before: { status: subscriber.status }, after: { status: nextStatus } });
  revalidatePath("/admin/marketing/email-subscription");
  return { ok: true } as const;
}
