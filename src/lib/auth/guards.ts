import { unstable_noStore as noStore } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function requireSuperAdmin(callbackUrl = "/admin") {
  noStore();

  const session = await auth();

  if (!session?.user) {
    redirect(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  }

  const currentUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      status: true
    }
  });

  if (!currentUser || currentUser.role !== "super_admin" || currentUser.status !== "active") {
    redirect("/login?error=forbidden");
  }

  return {
    ...session,
    user: {
      ...session.user,
      id: currentUser.id,
      email: currentUser.email,
      name: currentUser.name,
      role: currentUser.role,
      status: currentUser.status
    }
  };
}
