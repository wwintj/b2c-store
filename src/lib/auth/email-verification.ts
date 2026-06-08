import { createHash, randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";

const tokenTtlMs = 1000 * 60 * 60 * 24;

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function createEmailVerificationToken(email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + tokenTtlMs);

  await prisma.emailVerificationToken.deleteMany({
    where: {
      email: normalizedEmail
    }
  });

  await prisma.emailVerificationToken.create({
    data: {
      email: normalizedEmail,
      tokenHash: hashToken(token),
      expiresAt
    }
  });

  return {
    token,
    expiresAt
  };
}

export async function verifyEmailVerificationToken(token: string) {
  const tokenHash = hashToken(token);
  const verificationToken = await prisma.emailVerificationToken.findUnique({
    where: {
      tokenHash
    }
  });

  const now = new Date();

  if (
    !verificationToken ||
    verificationToken.consumedAt ||
    verificationToken.expiresAt <= now
  ) {
    return null;
  }

  const user = await prisma.user.update({
    where: {
      email: verificationToken.email
    },
    data: {
      emailVerifiedAt: now
    }
  });

  await prisma.emailVerificationToken.update({
    where: {
      tokenHash
    },
    data: {
      consumedAt: now
    }
  });

  return user;
}
