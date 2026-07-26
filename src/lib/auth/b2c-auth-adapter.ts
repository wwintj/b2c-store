import type {
  Adapter,
  AdapterAccount,
  AdapterAccountType,
  AdapterUser
} from "next-auth/adapters";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type StoredUser = {
  id: string;
  email: string;
  emailVerifiedAt: Date | null;
  name: string | null;
  image: string | null;
  role: "customer" | "super_admin";
  status: "active" | "disabled";
  authVersion: number;
};

const allowedGoogleAccountTypes = new Set<AdapterAccountType>(["oauth", "oidc"]);

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function sanitizeName(value: unknown) {
  if (typeof value !== "string") return null;
  const normalized = value.trim().slice(0, 191);
  return normalized || null;
}

function sanitizeImage(value: unknown) {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  if (!normalized || normalized.length > 191) return null;

  try {
    const url = new URL(normalized);
    return url.protocol === "http:" || url.protocol === "https:" ? normalized : null;
  } catch {
    return null;
  }
}

function toAdapterUser(user: StoredUser): AdapterUser {
  return {
    id: user.id,
    email: user.email,
    emailVerified: user.emailVerifiedAt,
    name: user.name,
    image: user.image,
    role: user.role,
    status: user.status,
    authVersion: user.authVersion
  };
}

const adapterUserSelect = {
  id: true,
  email: true,
  emailVerifiedAt: true,
  name: true,
  image: true,
  role: true,
  status: true,
  authVersion: true
} satisfies Prisma.UserSelect;

export type GoogleAccountLinkDecision =
  | "create"
  | "existing"
  | "missing_or_ineligible_user"
  | "provider_account_conflict"
  | "different_google_account";

export function evaluateGoogleAccountLink({
  targetUser,
  targetUserId,
  providerAccountOwnerUserId,
  existingGoogleProviderAccountId,
  providerAccountId
}: {
  targetUser: { role: string; status: string } | null;
  targetUserId: string;
  providerAccountOwnerUserId: string | null;
  existingGoogleProviderAccountId: string | null;
  providerAccountId: string;
}): GoogleAccountLinkDecision {
  if (
    !targetUser ||
    targetUser.role !== "customer" ||
    targetUser.status !== "active"
  ) {
    return "missing_or_ineligible_user";
  }

  if (providerAccountOwnerUserId) {
    return providerAccountOwnerUserId === targetUserId
      ? "existing"
      : "provider_account_conflict";
  }

  if (existingGoogleProviderAccountId) {
    return existingGoogleProviderAccountId === providerAccountId
      ? "existing"
      : "different_google_account";
  }

  return "create";
}

export function toStoredGoogleAccountData(account: AdapterAccount) {
  if (
    account.provider !== "google" ||
    !allowedGoogleAccountTypes.has(account.type) ||
    !account.providerAccountId?.trim() ||
    !account.userId?.trim()
  ) {
    throw new Error("Unsupported OAuth account link.");
  }

  return {
    userId: account.userId,
    type: account.type,
    provider: "google",
    providerAccountId: account.providerAccountId
  };
}

function toAdapterAccount(account: {
  userId: string;
  type: string;
  provider: string;
  providerAccountId: string;
}): AdapterAccount {
  if (!allowedGoogleAccountTypes.has(account.type as AdapterAccountType)) {
    throw new Error("Unsupported stored OAuth account type.");
  }

  return {
    userId: account.userId,
    type: account.type as AdapterAccountType,
    provider: account.provider,
    providerAccountId: account.providerAccountId
  };
}

async function linkGoogleAccount(account: AdapterAccount) {
  const data = toStoredGoogleAccountData(account);

  try {
    return await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT id
        FROM users
        WHERE id = ${data.userId}
        FOR UPDATE
      `;

      const [targetUser, providerAccount, existingGoogleAccount] = await Promise.all([
        tx.user.findUnique({
          where: { id: data.userId },
          select: { id: true, role: true, status: true }
        }),
        tx.authAccount.findUnique({
          where: {
            provider_providerAccountId: {
              provider: data.provider,
              providerAccountId: data.providerAccountId
            }
          },
          select: {
            userId: true,
            type: true,
            provider: true,
            providerAccountId: true
          }
        }),
        tx.authAccount.findFirst({
          where: {
            userId: data.userId,
            provider: data.provider
          },
          select: {
            userId: true,
            type: true,
            provider: true,
            providerAccountId: true
          }
        })
      ]);

      const decision = evaluateGoogleAccountLink({
        targetUser,
        targetUserId: data.userId,
        providerAccountOwnerUserId: providerAccount?.userId ?? null,
        existingGoogleProviderAccountId:
          existingGoogleAccount?.providerAccountId ?? null,
        providerAccountId: data.providerAccountId
      });

      if (decision === "missing_or_ineligible_user") {
        throw new Error("OAuth account cannot be linked to this user.");
      }
      if (decision === "provider_account_conflict") {
        throw new Error("OAuth account is already linked to another user.");
      }
      if (decision === "different_google_account") {
        throw new Error("User already has a different Google account.");
      }

      await tx.user.updateMany({
        where: {
          id: data.userId,
          emailVerifiedAt: null
        },
        data: {
          emailVerifiedAt: new Date()
        }
      });

      if (decision === "existing") {
        return toAdapterAccount(providerAccount ?? existingGoogleAccount!);
      }

      const created = await tx.authAccount.create({
        data,
        select: {
          userId: true,
          type: true,
          provider: true,
          providerAccountId: true
        }
      });

      return toAdapterAccount(created);
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const existing = await prisma.authAccount.findUnique({
        where: {
          provider_providerAccountId: {
            provider: data.provider,
            providerAccountId: data.providerAccountId
          }
        },
        select: {
          userId: true,
          type: true,
          provider: true,
          providerAccountId: true
        }
      });

      if (existing?.userId === data.userId) {
        return toAdapterAccount(existing);
      }
    }

    throw error;
  }
}

export function B2cAuthAdapter(): Adapter {
  return {
    async createUser(user) {
      const email = normalizeEmail(user.email);
      if (!email) throw new Error("Google account did not provide an email.");

      const created = await prisma.user.create({
        data: {
          email,
          emailVerifiedAt: new Date(),
          name: sanitizeName(user.name),
          image: sanitizeImage(user.image),
          passwordHash: null,
          role: "customer",
          status: "active"
        },
        select: adapterUserSelect
      });

      return toAdapterUser(created);
    },

    async getUser(id) {
      const user = await prisma.user.findUnique({
        where: { id },
        select: adapterUserSelect
      });
      return user ? toAdapterUser(user) : null;
    },

    async getUserByEmail(email) {
      const user = await prisma.user.findUnique({
        where: { email: normalizeEmail(email) },
        select: adapterUserSelect
      });
      return user ? toAdapterUser(user) : null;
    },

    async getUserByAccount({ provider, providerAccountId }) {
      const account = await prisma.authAccount.findUnique({
        where: {
          provider_providerAccountId: {
            provider,
            providerAccountId
          }
        },
        select: {
          user: {
            select: adapterUserSelect
          }
        }
      });
      return account ? toAdapterUser(account.user) : null;
    },

    async updateUser(user) {
      const updated = await prisma.user.update({
        where: { id: user.id },
        data: {
          ...(user.email !== undefined
            ? { email: normalizeEmail(user.email) }
            : {}),
          ...(user.emailVerified !== undefined
            ? { emailVerifiedAt: user.emailVerified }
            : {}),
          ...(user.name !== undefined ? { name: sanitizeName(user.name) } : {}),
          ...(user.image !== undefined ? { image: sanitizeImage(user.image) } : {})
        },
        select: adapterUserSelect
      });
      return toAdapterUser(updated);
    },

    async getAccount(providerAccountId, provider) {
      const account = await prisma.authAccount.findUnique({
        where: {
          provider_providerAccountId: {
            provider,
            providerAccountId
          }
        },
        select: {
          userId: true,
          type: true,
          provider: true,
          providerAccountId: true
        }
      });
      return account ? toAdapterAccount(account) : null;
    },

    linkAccount: linkGoogleAccount
  };
}
