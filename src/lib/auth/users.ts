import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/auth/password";

export async function getUserByEmail(email: string) {
  return prisma.user.findUnique({
    where: {
      email: email.trim().toLowerCase()
    }
  });
}

export async function verifyEmailPasswordLogin(email: string, password: string) {
  const user = await getUserByEmail(email);

  if (!user || user.status !== "active" || !user.passwordHash) {
    return null;
  }

  const passwordValid = await verifyPassword(password, user.passwordHash);
  if (!passwordValid) {
    return null;
  }

  return user;
}
