import { redirect } from "next/navigation";
import { auth } from "@/auth";

export async function requireSuperAdmin(callbackUrl = "/admin") {
  const session = await auth();

  if (!session?.user) {
    redirect(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  }

  if (session.user.role !== "super_admin" || session.user.status !== "active") {
    redirect("/login?error=forbidden");
  }

  return session;
}
