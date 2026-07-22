import { unstable_noStore as noStore } from "next/cache";
import { redirect } from "next/navigation";
import { getRawAuthSession } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function requireSuperAdmin(callbackUrl = "/admin") {
  const result = await checkSuperAdminAccess();
  if (!result.ok) {
    redirect(
      result.reason === "AUTH_REQUIRED"
        ? `/login?callbackUrl=${encodeURIComponent(callbackUrl)}`
        : result.reason === "SESSION_EXPIRED"
          ? "/login?message=session_expired"
          : "/login?error=forbidden"
    );
  }
  return result.session;
}

export async function checkSuperAdminAccess() {
  noStore();

  const session = await getRawAuthSession();

  if (!session?.user) {
    return { ok: false as const, reason: "AUTH_REQUIRED" as const };
  }

  const currentUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      status: true,
      authVersion: true
    }
  });

  if (
    !currentUser ||
    currentUser.role !== "super_admin" ||
    currentUser.status !== "active" ||
    currentUser.authVersion !== (session.user.authVersion ?? 0)
  ) {
    return {
      ok: false as const,
      reason: currentUser && currentUser.authVersion !== (session.user.authVersion ?? 0)
        ? "SESSION_EXPIRED" as const
        : "FORBIDDEN" as const
    };
  }

  return {
    ok: true as const,
    session: {
      ...session,
      user: {
        ...session.user,
        id: currentUser.id,
        email: currentUser.email,
        name: currentUser.name,
        role: currentUser.role,
        status: currentUser.status,
        authVersion: currentUser.authVersion
      }
    }
  };
}
