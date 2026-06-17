"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";

export async function unlockLoginLock(id: string) {
  await requireSuperAdmin("/admin/security/login-attempts");

  if (!id) {
    return {
      ok: false,
      message: "缺少鎖定記錄 ID。"
    };
  }

  try {
    await prisma.loginLock.delete({
      where: {
        id
      }
    });

    revalidatePath("/admin/security/login-attempts");

    return {
      ok: true,
      message: "已解除鎖定。"
    };
  } catch {
    return {
      ok: false,
      message: "解除鎖定失敗，請稍後再試。"
    };
  }
}
