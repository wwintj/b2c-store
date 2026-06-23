import { PrismaClient } from "@prisma/client";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { hashPassword, verifyPassword } from "../../src/lib/auth/password";

const prisma = new PrismaClient();

function requiredAdminInput() {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase() ?? "";
  const password = process.env.SEED_ADMIN_PASSWORD ?? "";
  const name = process.env.SEED_ADMIN_NAME?.trim() || "Super Admin";

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("SEED_ADMIN_EMAIL must be a valid email address.");
  }
  if (password.length < 12) {
    throw new Error("SEED_ADMIN_PASSWORD must contain at least 12 characters.");
  }
  if (name.length > 100) {
    throw new Error("SEED_ADMIN_NAME must contain at most 100 characters.");
  }
  if (/[\r\n]/.test(name)) {
    throw new Error("SEED_ADMIN_NAME cannot contain line breaks.");
  }

  return { email, password, name };
}

async function confirmExistingUser(email: string) {
  if (process.env.SEED_ADMIN_ALLOW_EXISTING_UPDATE === "true") {
    return;
  }
  if (!stdin.isTTY || !stdout.isTTY) {
    throw new Error(
      `User ${email} already exists. To update it non-interactively, set SEED_ADMIN_ALLOW_EXISTING_UPDATE=true.`
    );
  }

  const prompt = createInterface({ input: stdin, output: stdout });
  try {
    const answer = await prompt.question(
      `User ${email} already exists. Promote/update it as super_admin? [y/N] `
    );
    if (!/^[Yy]([Ee][Ss])?$/.test(answer.trim())) {
      throw new Error("Existing user update was cancelled.");
    }
  } finally {
    prompt.close();
  }
}

async function main() {
  const { email, password, name } = requiredAdminInput();
  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true }
  });

  if (existing) {
    await confirmExistingUser(email);
  }

  const passwordHash = await hashPassword(password);
  const admin = await prisma.user.upsert({
    where: { email },
    update: {
      email,
      name,
      passwordHash,
      role: "super_admin",
      status: "active",
      emailVerifiedAt: new Date()
    },
    create: {
      email,
      name,
      passwordHash,
      role: "super_admin",
      status: "active",
      emailVerifiedAt: new Date()
    },
    select: {
      passwordHash: true
    }
  });

  if (!admin.passwordHash || !(await verifyPassword(password, admin.passwordHash))) {
    throw new Error(`Password verification failed for admin: ${email}`);
  }

  const clearedLocks = await prisma.loginLock.deleteMany({
    where: {
      OR: [
        { scope: "email", key: email },
        { scope: "email_ip", key: { startsWith: `${email}|` } }
      ]
    }
  });

  console.log("Initial super_admin is ready.");
  console.log(`Email: ${email}`);
  console.log(`Name: ${name}`);
  console.log(`Password verification passed for admin: ${email}`);
  console.log(`Cleared login locks for admin email: ${clearedLocks.count}`);
  console.log("Login URL: /admin");
}

main()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error(`Failed to create initial super_admin: ${message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
