import { redirect } from "next/navigation";
import { auth } from "@/auth";

export async function requireSuperAdmin() {
  const session = await auth();

  if (!session?.user) {
    redirect("/zh/login?callbackUrl=/admin");
  }

  if (session.user.role !== "super_admin" || session.user.status !== "active") {
    redirect("/zh/login?error=forbidden");
  }

  return session;
}
