"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/auth/password";

export type ChangePasswordResult = {
  ok: boolean;
  error?: "unauthorized" | "invalid_current_password" | "password_mismatch" | "password_required" | "password_unchanged";
};

export async function changeCurrentPassword(formData: FormData): Promise<ChangePasswordResult> {
  const session = await auth();

  if (
    !session?.user?.id ||
    session.user.role !== "super_admin" ||
    session.user.status !== "active"
  ) {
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

  const passwordHash = await hashPassword(newPassword);

  await prisma.user.update({
    where: {
      id: user.id
    },
    data: {
      passwordHash
    }
  });

  return {
    ok: true
  };
}
