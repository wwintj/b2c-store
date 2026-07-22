"use server";

import { Prisma, type UserRole, type UserStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  captureAuditRequestContext,
  writeAuditLog,
  writeAuditLogWithClient
} from "@/lib/admin/audit-log";
import {
  assertActiveSuperAdminRemains,
  LastActiveSuperAdminError
} from "@/lib/admin/super-admin-guard";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { validatePasswordPolicy } from "@/lib/auth/password-policy";
import { prisma } from "@/lib/prisma";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function usersPath(params: Record<string, string> = {}) {
  const query = new URLSearchParams(params);
  return `/admin/users${query.size ? `?${query}` : ""}`;
}

function editPath(id: string, params: Record<string, string> = {}) {
  const query = new URLSearchParams(params);
  return `/admin/users/${id}${query.size ? `?${query}` : ""}`;
}

function newPath(error?: string) {
  return error ? `/admin/users/new?error=${encodeURIComponent(error)}` : "/admin/users/new";
}

function readRole(value: string): UserRole | null {
  return value === "customer" || value === "super_admin" ? value : null;
}

function readStatus(value: string): UserStatus | null {
  return value === "active" || value === "disabled" ? value : null;
}

function actorFromSession(session: Awaited<ReturnType<typeof requireSuperAdmin>>) {
  return { id: session.user.id, email: session.user.email, role: session.user.role };
}

function passwordFormError(password: string, confirmation: string) {
  if (password !== confirmation) return "password_mismatch";
  return validatePasswordPolicy(password);
}

function revalidateUser(id: string) {
  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${id}`);
}

export async function createAdminUser(formData: FormData) {
  const session = await requireSuperAdmin("/admin/users/new");
  const name = text(formData.get("name"));
  const email = text(formData.get("email")).toLowerCase();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");
  const role = readRole(text(formData.get("role")));
  const status = readStatus(text(formData.get("status")));

  if (!emailPattern.test(email) || !role || !status) redirect(newPath("invalid_fields"));
  const passwordError = passwordFormError(password, confirmPassword);
  if (passwordError) redirect(newPath(passwordError));

  const [passwordHash, requestContext] = await Promise.all([
    hashPassword(password),
    captureAuditRequestContext()
  ]);

  try {
    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: { email, name: name || null, passwordHash, role, status },
        select: { id: true }
      });
      await writeAuditLogWithClient(tx, {
        action: "create_user",
        entityType: "user",
        entityId: created.id,
        entityLabel: email,
        after: { email, name: name || null, role, status },
        metadata: { passwordSet: true },
        actor: actorFromSession(session),
        requestContext
      });
      return created;
    });
    revalidatePath("/admin/users");
    redirect(editPath(user.id, { saved: "created" }));
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      redirect(newPath("email_exists"));
    }
    throw error;
  }
}

export async function updateUserProfile(formData: FormData) {
  const session = await requireSuperAdmin("/admin/users");
  const id = text(formData.get("id"));
  const name = text(formData.get("name"));
  const email = text(formData.get("email")).toLowerCase();
  if (!id || !emailPattern.test(email)) redirect(editPath(id, { error: "invalid_fields" }));
  const requestContext = await captureAuditRequestContext();

  try {
    await prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({
        where: { id },
        select: { id: true, email: true, name: true, role: true, status: true, emailVerifiedAt: true, authVersion: true }
      });
      if (!target) throw new Error("user_not_found");
      const emailChanged = target.email !== email;
      await tx.user.update({
        where: { id },
        data: {
          name: name || null,
          email,
          ...(emailChanged ? { emailVerifiedAt: null, authVersion: { increment: 1 } } : {})
        }
      });
      await writeAuditLogWithClient(tx, {
        action: emailChanged ? "update_user_email" : "update_user_profile",
        entityType: "user",
        entityId: id,
        entityLabel: email,
        before: { email: target.email, name: target.name, emailVerifiedAt: target.emailVerifiedAt, authVersion: target.authVersion },
        after: {
          email,
          name: name || null,
          emailVerifiedAt: emailChanged ? null : target.emailVerifiedAt,
          authVersion: target.authVersion + (emailChanged ? 1 : 0)
        },
        actor: actorFromSession(session),
        requestContext
      });
    });
    revalidateUser(id);
    redirect(editPath(id, { saved: "profile" }));
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      redirect(editPath(id, { error: "email_exists" }));
    }
    if (error instanceof Error && error.message === "user_not_found") redirect(usersPath({ error: "not_found" }));
    throw error;
  }
}

export async function updateUserAccess(formData: FormData) {
  const session = await requireSuperAdmin("/admin/users");
  const id = text(formData.get("id"));
  const role = readRole(text(formData.get("role")));
  const status = readStatus(text(formData.get("status")));
  const confirmed = text(formData.get("confirmAccess")) === "confirm";
  if (!id || !role || !status) redirect(editPath(id, { error: "invalid_fields" }));
  if (id === session.user.id && (role !== "super_admin" || status !== "active")) {
    redirect(editPath(id, { error: "cannot_downgrade_self" }));
  }
  const requestContext = await captureAuditRequestContext();

  try {
    await prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({
        where: { id },
        select: { id: true, email: true, role: true, status: true, authVersion: true }
      });
      if (!target) throw new Error("user_not_found");
      if ((target.role !== role || target.status !== status) && !confirmed) throw new Error("confirmation_required");
      await assertActiveSuperAdminRemains(tx, target, { role, status });
      const changed = target.role !== role || target.status !== status;
      await tx.user.update({
        where: { id },
        data: { role, status, ...(changed ? { authVersion: { increment: 1 } } : {}) }
      });
      const action = target.status !== status
        ? status === "disabled" ? "disable_user" : "enable_user"
        : target.role !== role ? "update_user_role" : "update_user_access";
      await writeAuditLogWithClient(tx, {
        action,
        entityType: "user",
        entityId: id,
        entityLabel: target.email,
        before: { role: target.role, status: target.status, authVersion: target.authVersion },
        after: { role, status, authVersion: target.authVersion + (changed ? 1 : 0) },
        actor: actorFromSession(session),
        requestContext
      });
    });
    revalidateUser(id);
    redirect(editPath(id, { saved: "access" }));
  } catch (error) {
    if (error instanceof LastActiveSuperAdminError) redirect(editPath(id, { error: "last_super_admin" }));
    if (error instanceof Error && error.message === "confirmation_required") redirect(editPath(id, { error: "confirmation_required" }));
    if (error instanceof Error && error.message === "user_not_found") redirect(usersPath({ error: "not_found" }));
    throw error;
  }
}

export async function resetUserPassword(formData: FormData) {
  const session = await requireSuperAdmin("/admin/users");
  const id = text(formData.get("id"));
  if (id === session.user.id) redirect(editPath(id, { error: "use_own_password_page" }));
  const administratorPassword = String(formData.get("administratorPassword") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");
  const passwordError = passwordFormError(password, confirmPassword);
  if (!id || passwordError) redirect(editPath(id, { error: passwordError || "invalid_fields" }));

  const administrator = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!administrator?.passwordHash || !(await verifyPassword(administratorPassword, administrator.passwordHash))) {
    redirect(editPath(id, { error: "administrator_password_invalid" }));
  }
  const targetBeforeReset = await prisma.user.findUnique({ where: { id }, select: { passwordHash: true } });
  if (!targetBeforeReset) redirect(usersPath({ error: "not_found" }));
  if (targetBeforeReset.passwordHash && await verifyPassword(password, targetBeforeReset.passwordHash)) {
    redirect(editPath(id, { error: "password_unchanged" }));
  }
  const [passwordHash, requestContext] = await Promise.all([hashPassword(password), captureAuditRequestContext()]);
  await prisma.$transaction(async (tx) => {
    const target = await tx.user.findUnique({ where: { id }, select: { id: true, email: true, authVersion: true, passwordChangedAt: true } });
    if (!target) throw new Error("user_not_found");
    await tx.user.update({
      where: { id },
      data: { passwordHash, passwordChangedAt: new Date(), authVersion: { increment: 1 } }
    });
    await writeAuditLogWithClient(tx, {
      action: "reset_user_password",
      entityType: "user",
      entityId: id,
      entityLabel: target.email,
      before: { authVersion: target.authVersion, passwordChangedAt: target.passwordChangedAt },
      after: { authVersion: target.authVersion + 1, passwordChangedAt: "updated" },
      metadata: { passwordChanged: true, administratorReauthenticated: true },
      actor: actorFromSession(session),
      requestContext
    });
  });
  revalidateUser(id);
  redirect(editPath(id, { saved: "password" }));
}

export async function forceSignOutUser(formData: FormData) {
  const session = await requireSuperAdmin("/admin/users");
  const id = text(formData.get("id"));
  if (!id) redirect(usersPath({ error: "invalid_fields" }));
  const requestContext = await captureAuditRequestContext();
  await prisma.$transaction(async (tx) => {
    const target = await tx.user.findUnique({ where: { id }, select: { id: true, email: true, authVersion: true } });
    if (!target) throw new Error("user_not_found");
    await tx.user.update({ where: { id }, data: { authVersion: { increment: 1 } } });
    await writeAuditLogWithClient(tx, {
      action: "force_sign_out_user",
      entityType: "user",
      entityId: id,
      entityLabel: target.email,
      before: { authVersion: target.authVersion },
      after: { authVersion: target.authVersion + 1 },
      actor: actorFromSession(session),
      requestContext
    });
  });
  revalidateUser(id);
  if (id === session.user.id) redirect("/login?message=session_expired");
  redirect(editPath(id, { saved: "signed_out" }));
}

export async function unlockUserLoginLocks(formData: FormData) {
  const session = await requireSuperAdmin("/admin/users");
  const id = text(formData.get("id"));
  const requestContext = await captureAuditRequestContext();
  await prisma.$transaction(async (tx) => {
    const target = await tx.user.findUnique({ where: { id }, select: { id: true, email: true } });
    if (!target) throw new Error("user_not_found");
    const result = await tx.loginLock.deleteMany({
      where: { OR: [{ scope: "email", key: target.email }, { scope: "email_ip", key: { startsWith: `${target.email}|` } }] }
    });
    await writeAuditLogWithClient(tx, {
      action: "unlock_user_login_locks",
      entityType: "user",
      entityId: id,
      entityLabel: target.email,
      after: { removedLocks: result.count },
      actor: actorFromSession(session),
      requestContext
    });
  });
  revalidateUser(id);
  redirect(editPath(id, { saved: "unlocked" }));
}

export async function permanentlyDeleteUser(formData: FormData) {
  const session = await requireSuperAdmin("/admin/users");
  const id = text(formData.get("id"));
  const administratorPassword = String(formData.get("administratorPassword") ?? "");
  const confirmation = text(formData.get("confirmation"));
  if (!id || id === session.user.id) redirect(editPath(id, { error: "cannot_delete_self" }));
  const administrator = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!administrator?.passwordHash || !(await verifyPassword(administratorPassword, administrator.passwordHash))) {
    redirect(editPath(id, { error: "administrator_password_invalid" }));
  }
  const requestContext = await captureAuditRequestContext();

  try {
    await prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({
        where: { id },
        select: { id: true, email: true, name: true, role: true, status: true }
      });
      if (!target) throw new Error("user_not_found");
      if (confirmation !== `DELETE ${target.email}`) throw new Error("confirmation_mismatch");
      await assertActiveSuperAdminRemains(tx, target, { deleted: true });
      const [orders, redemptions, reviews, reviewEdits, contacts, addresses] = await Promise.all([
        tx.order.count({ where: { userId: id } }),
        tx.couponRedemption.count({ where: { userId: id } }),
        tx.productReview.count({ where: { userId: id } }),
        tx.productReviewEditRequest.count({ where: { userId: id } }),
        tx.contactMessage.count({ where: { userId: id } }),
        tx.userAddress.count({ where: { userId: id } })
      ]);
      const businessHistory = { orders, redemptions, reviews, reviewEdits, contacts, addresses };
      if (Object.values(businessHistory).some((count) => count > 0)) throw new Error("business_history_exists");
      await writeAuditLogWithClient(tx, {
        action: "permanently_delete_user",
        entityType: "user",
        entityId: id,
        entityLabel: target.email,
        before: { ...target, businessHistory },
        after: { deleted: true },
        metadata: { administratorReauthenticated: true, confirmationMatched: true },
        actor: actorFromSession(session),
        requestContext
      });
      await tx.user.delete({ where: { id } });
    });
    revalidatePath("/admin/users");
    redirect(usersPath({ saved: "deleted" }));
  } catch (error) {
    if (error instanceof LastActiveSuperAdminError) redirect(editPath(id, { error: "last_super_admin" }));
    if (error instanceof Error && ["confirmation_mismatch", "business_history_exists"].includes(error.message)) {
      redirect(editPath(id, { error: error.message }));
    }
    throw error;
  }
}

// Kept for older forms while the account workspace uses the split actions above.
export async function updateAdminUser(formData: FormData) {
  return updateUserProfile(formData);
}

export async function deleteAdminUser(formData: FormData) {
  await requireSuperAdmin("/admin/users");
  const id = text(formData.get("id"));
  await writeAuditLog({
    action: "blocked_legacy_delete_user",
    entityType: "user",
    entityId: id,
    metadata: { reason: "permanent_delete_requires_reauthentication" }
  });
  redirect(editPath(id, { error: "use_danger_zone" }));
}
