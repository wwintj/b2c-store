"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { captureAuditRequestContext, writeAuditLogWithClient } from "@/lib/admin/audit-log";

export async function unlockLoginLock(id: string) {
  const session = await requireSuperAdmin("/admin/security/locks");

  if (!id) {
    return {
      ok: false,
      message: "缺少锁定记录 ID。"
    };
  }

  try {
    const requestContext = await captureAuditRequestContext();
    const removed = await prisma.$transaction(async (tx) => {
      const lock = await tx.loginLock.findUnique({ where: { id } });
      if (!lock) return false;
      await tx.loginLock.delete({ where: { id } });
      await writeAuditLogWithClient(tx, {
        action: "unlock_login_lock",
        entityType: "login_lock",
        entityId: lock.id,
        entityLabel: lock.key,
        before: {
          scope: lock.scope,
          key: lock.key,
          reason: lock.reason,
          lockedUntil: lock.lockedUntil
        },
        after: { deleted: true },
        actor: { id: session.user.id, email: session.user.email, role: session.user.role },
        requestContext
      });
      return true;
    });
    if (!removed) return { ok: false, message: "锁定记录不存在或已被解除。" };

    revalidatePath("/admin/security/login-attempts");
    revalidatePath("/admin/security/locks");
    revalidatePath("/admin/security");

    return {
      ok: true,
      message: "已解除锁定。"
    };
  } catch {
    return {
      ok: false,
      message: "解除锁定失败，请稍后再试。"
    };
  }
}
