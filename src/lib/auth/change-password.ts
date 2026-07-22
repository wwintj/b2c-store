"use server";

import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { validatePasswordPolicy, type PasswordPolicyError } from "@/lib/auth/password-policy";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { captureAuditRequestContext, writeAuditLogWithClient } from "@/lib/admin/audit-log";

export type ChangePasswordResult = {
  ok: boolean;
  error?: "unauthorized" | "invalid_current_password" | "password_mismatch" | "password_required" | "password_unchanged" | PasswordPolicyError;
};

export async function changeCurrentPassword(formData: FormData): Promise<ChangePasswordResult> {
  let session;
  try {
    session = await requireSuperAdmin("/admin/change-password");
  } catch {
    return {
      ok: false,
      error: "unauthorized"
    };
  }

  const currentPassword = String(formData.get("currentPassword") ?? "");
  const newPassword = String(formData.get("newPassword") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (!currentPassword || !newPassword || !confirmPassword) {
    return {
      ok: false,
      error: "password_required"
    };
  }

  if (newPassword !== confirmPassword) {
    return {
      ok: false,
      error: "password_mismatch"
    };
  }

  const policyError = validatePasswordPolicy(newPassword);
  if (policyError) return { ok: false, error: policyError };

  const user = await prisma.user.findUnique({
    where: {
      id: session.user.id
    }
  });

  if (!user || user.status !== "active" || user.role !== "super_admin" || !user.passwordHash) {
    return {
      ok: false,
      error: "unauthorized"
    };
  }

  const currentPasswordValid = await verifyPassword(currentPassword, user.passwordHash);
  if (!currentPasswordValid) {
    return {
      ok: false,
      error: "invalid_current_password"
    };
  }

  const passwordUnchanged = await verifyPassword(newPassword, user.passwordHash);
  if (passwordUnchanged) {
    return {
      ok: false,
      error: "password_unchanged"
    };
  }

  const [passwordHash, requestContext] = await Promise.all([
    hashPassword(newPassword),
    captureAuditRequestContext()
  ]);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        passwordChangedAt: new Date(),
        authVersion: { increment: 1 }
      }
    });
    await writeAuditLogWithClient(tx, {
      action: "change_own_password",
      entityType: "user",
      entityId: user.id,
      entityLabel: user.email,
      before: { authVersion: user.authVersion, passwordChangedAt: user.passwordChangedAt },
      after: { authVersion: user.authVersion + 1, passwordChangedAt: "updated" },
      metadata: { passwordChanged: true },
      actor: { id: session.user.id, email: session.user.email, role: session.user.role },
      requestContext
    });
  });

  return {
    ok: true
  };
}
