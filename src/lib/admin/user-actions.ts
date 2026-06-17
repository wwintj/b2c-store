"use server";

import { Prisma, type UserRole, type UserStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/password";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { prisma } from "@/lib/prisma";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function usersPath(error?: string) {
  return error ? `/admin/users?error=${encodeURIComponent(error)}` : "/admin/users";
}

function editPath(id: string, error?: string) {
  return error
    ? `/admin/users/${id}?error=${encodeURIComponent(error)}`
    : `/admin/users/${id}`;
}

function newPath(error?: string) {
  return error ? `/admin/users/new?error=${encodeURIComponent(error)}` : "/admin/users/new";
}

function readRole(value: string): UserRole | null {
  if (value === "customer" || value === "super_admin") {
    return value;
  }

  return null;
}

function readStatus(value: string): UserStatus | null {
  if (value === "active" || value === "disabled") {
    return value;
  }

  return null;
}

async function superAdminCount() {
  return prisma.user.count({
    where: {
      role: "super_admin",
      status: "active"
    }
  });
}

function validatePassword(password: string, confirmPassword: string) {
  if (password.length < 8) {
    return "password_too_short";
  }

  if (password !== confirmPassword) {
    return "password_mismatch";
  }

  return "";
}

export async function createAdminUser(formData: FormData) {
  await requireSuperAdmin("/admin/users/new");

  const name = text(formData.get("name"));
  const email = text(formData.get("email")).toLowerCase();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");
  const role = readRole(text(formData.get("role")));
  const status = readStatus(text(formData.get("status")));

  if (!emailPattern.test(email) || !role || !status) {
    redirect(newPath("invalid_fields"));
  }

  const passwordError = validatePassword(password, confirmPassword);
  if (passwordError) {
    redirect(newPath(passwordError));
  }

  try {
    const user = await prisma.user.create({
      data: {
        email,
        name: name || null,
        passwordHash: await hashPassword(password),
        role,
        status
      },
      select: {
        id: true
      }
    });

    await writeAuditLog({
      action: "create_user",
      entityType: "user",
      entityId: user.id,
      entityLabel: email,
      after: {
        email,
        name: name || null,
        role,
        status
      },
      metadata: {
        passwordSet: true
      }
    });

    revalidatePath("/admin/users");
    redirect(`/admin/users/${user.id}?saved=created`);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      redirect(newPath("email_exists"));
    }

    throw error;
  }
}

export async function updateAdminUser(formData: FormData) {
  const session = await requireSuperAdmin("/admin/users");

  const id = text(formData.get("id"));
  const name = text(formData.get("name"));
  const email = text(formData.get("email")).toLowerCase();
  const role = readRole(text(formData.get("role")));
  const status = readStatus(text(formData.get("status")));
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (!id || !emailPattern.test(email) || !role || !status) {
    redirect(editPath(id, "invalid_fields"));
  }

  const target = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      status: true
    }
  });

  if (!target) {
    redirect(usersPath("not_found"));
  }

  const isEditingSelf = target.id === session.user.id;
  const wouldRemoveActiveSuperAdmin =
    target.role === "super_admin" && (role !== "super_admin" || status !== "active");

  if (isEditingSelf && (role !== "super_admin" || status !== "active")) {
    redirect(editPath(id, "cannot_downgrade_self"));
  }

  if (wouldRemoveActiveSuperAdmin && (await superAdminCount()) <= 1) {
    redirect(editPath(id, "last_super_admin"));
  }

  const data: Prisma.UserUpdateInput = {
    email,
    name: name || null,
    role,
    status
  };

  if (password || confirmPassword) {
    const passwordError = validatePassword(password, confirmPassword);
    if (passwordError) {
      redirect(editPath(id, passwordError));
    }

    data.passwordHash = await hashPassword(password);
  }

  try {
    await prisma.user.update({
      where: { id },
      data
    });

    await writeAuditLog({
      action: target.role !== role ? "update_user_role" : "update_user",
      entityType: "user",
      entityId: id,
      entityLabel: email,
      before: {
        email: target.email,
        name: target.name,
        role: target.role,
        status: target.status
      },
      after: {
        email,
        name: name || null,
        role,
        status
      },
      metadata: {
        passwordChanged: Boolean(password || confirmPassword)
      }
    });

    revalidatePath("/admin/users");
    revalidatePath(`/admin/users/${id}`);
    redirect(`/admin/users/${id}?saved=updated`);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      redirect(editPath(id, "email_exists"));
    }

    throw error;
  }
}

export async function deleteAdminUser(formData: FormData) {
  const session = await requireSuperAdmin("/admin/users");

  const id = text(formData.get("id"));
  if (!id) {
    redirect(usersPath("invalid_fields"));
  }

  const target = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      status: true
    }
  });

  if (!target) {
    redirect(usersPath("not_found"));
  }

  if (target.id === session.user.id) {
    redirect(editPath(id, "cannot_delete_self"));
  }

  if (
    target.role === "super_admin" &&
    target.status === "active" &&
    (await superAdminCount()) <= 1
  ) {
    redirect(editPath(id, "last_super_admin"));
  }

  await prisma.user.delete({
    where: { id }
  });

  await writeAuditLog({
    action: "delete_user",
    entityType: "user",
    entityId: target.id,
    entityLabel: target.email,
    before: {
      email: target.email,
      name: target.name,
      role: target.role,
      status: target.status
    },
    after: {
      deleted: true
    }
  });

  revalidatePath("/admin/users");
  redirect("/admin/users?deleted=1");
}
