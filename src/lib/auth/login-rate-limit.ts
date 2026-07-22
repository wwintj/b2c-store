import { prisma } from "@/lib/prisma";

const minute = 60 * 1000;

export const loginSecurityRules = {
  ip: {
    windowMs: 15 * minute,
    threshold: 20,
    lockMs: 30 * minute
  },
  emailIp: {
    windowMs: 15 * minute,
    threshold: 5,
    lockMs: 15 * minute
  },
  email: {
    windowMs: 15 * minute,
    threshold: 5,
    lockMs: 15 * minute
  },
  adminEmail: {
    windowMs: 15 * minute,
    threshold: 5,
    lockMs: 30 * minute
  }
};

const rules = loginSecurityRules;

type FailureReason = "missing_credentials" | "invalid_credentials";
type BlockedReason = "locked_ip" | "locked_email_ip" | "locked_email";

type LoginContext = {
  email: string;
  ipAddress: string;
  userAgent: string | null;
  path?: string | null;
};

type UserContext = {
  userId: string | null;
  role: string | null;
};

function lockKeyForEmailIp(email: string, ipAddress: string) {
  return `${email}|${ipAddress}`;
}

function hasKnownIp(ipAddress: string) {
  return Boolean(ipAddress && ipAddress !== "unknown");
}

function lockScopes(email: string, ipAddress: string) {
  const locks = [
    { scope: "email_ip", key: lockKeyForEmailIp(email, ipAddress) },
    { scope: "email", key: email }
  ];

  if (hasKnownIp(ipAddress)) {
    locks.unshift({ scope: "ip", key: ipAddress });
  }

  return locks;
}

function isAdminRole(role: string | null) {
  return role === "super_admin" || role === "admin";
}

async function getUserContext(email: string): Promise<UserContext> {
  const user = await prisma.user.findUnique({
    where: {
      email
    },
    select: {
      id: true,
      role: true
    }
  });

  return {
    userId: user?.id ?? null,
    role: user?.role ?? null
  };
}

async function deleteExpiredLocks(now: Date, locks: Array<{ scope: string; key: string }>) {
  await prisma.loginLock.deleteMany({
    where: {
      lockedUntil: {
        lte: now
      },
      OR: locks
    }
  });
}

async function upsertLock(scope: string, key: string, lockedUntil: Date, reason: string) {
  await prisma.loginLock.upsert({
    where: {
      scope_key: {
        scope,
        key
      }
    },
    update: {
      lockedUntil,
      reason
    },
    create: {
      scope,
      key,
      lockedUntil,
      reason
    }
  });
}

async function createLoginAttempt({
  email,
  ipAddress,
  userAgent,
  path,
  success,
  reason,
  userId,
  role
}: LoginContext &
  UserContext & {
    success: boolean;
    reason: string;
  }) {
  await prisma.loginAttempt.create({
    data: {
      email,
      ipAddress,
      userAgent,
      success,
      reason,
      userId,
      role,
      path
    }
  });
}

export async function assertLoginAllowed(email: string, ipAddress: string) {
  const now = new Date();
  const locks = lockScopes(email, ipAddress);

  await deleteExpiredLocks(now, locks);

  const activeLock = await prisma.loginLock.findFirst({
    where: {
      lockedUntil: {
        gt: now
      },
      OR: locks
    },
    orderBy: {
      lockedUntil: "desc"
    }
  });

  return activeLock?.scope ?? null;
}

export async function recordLoginBlocked({
  email,
  ipAddress,
  userAgent,
  path,
  reason
}: LoginContext & {
  reason: BlockedReason;
}) {
  const userContext = await getUserContext(email);

  await createLoginAttempt({
    email,
    ipAddress,
    userAgent,
    path,
    success: false,
    reason,
    ...userContext
  });
}

export async function recordLoginFailure({
  email,
  ipAddress,
  userAgent,
  path,
  reason
}: LoginContext & {
  reason: FailureReason;
}) {
  const now = new Date();
  const userContext = await getUserContext(email);
  const emailRule = isAdminRole(userContext.role) ? rules.adminEmail : rules.email;

  await createLoginAttempt({
    email,
    ipAddress,
    userAgent,
    path,
    success: false,
    reason,
    ...userContext
  });

  const [ipFailures, emailIpFailures, emailFailures] = await Promise.all([
    hasKnownIp(ipAddress)
      ? prisma.loginAttempt.count({
          where: {
            ipAddress,
            success: false,
            reason: {
              in: ["missing_credentials", "invalid_credentials"]
            },
            createdAt: {
              gte: new Date(now.getTime() - rules.ip.windowMs)
            }
          }
        })
      : Promise.resolve(0),
    prisma.loginAttempt.count({
      where: {
        email,
        ipAddress,
        success: false,
        reason: {
          in: ["missing_credentials", "invalid_credentials"]
        },
        createdAt: {
          gte: new Date(now.getTime() - rules.emailIp.windowMs)
        }
      }
    }),
    prisma.loginAttempt.count({
      where: {
        email,
        success: false,
        reason: {
          in: ["missing_credentials", "invalid_credentials"]
        },
        createdAt: {
          gte: new Date(now.getTime() - emailRule.windowMs)
        }
      }
    })
  ]);

  if (hasKnownIp(ipAddress) && ipFailures >= rules.ip.threshold) {
    await upsertLock(
      "ip",
      ipAddress,
      new Date(now.getTime() + rules.ip.lockMs),
      "too_many_ip_failures"
    );
  }

  if (emailIpFailures >= rules.emailIp.threshold) {
    await upsertLock(
      "email_ip",
      lockKeyForEmailIp(email, ipAddress),
      new Date(now.getTime() + rules.emailIp.lockMs),
      "too_many_email_ip_failures"
    );
  }

  if (emailFailures >= emailRule.threshold) {
    await upsertLock(
      "email",
      email,
      new Date(now.getTime() + emailRule.lockMs),
      isAdminRole(userContext.role) ? "too_many_admin_email_failures" : "too_many_email_failures"
    );
  }
}

export async function recordLoginSuccess({
  email,
  ipAddress,
  userAgent,
  path,
  userId,
  role
}: LoginContext & {
  userId: string;
  role: string;
}) {
  const locks = lockScopes(email, ipAddress);

  await prisma.$transaction([
    prisma.loginLock.deleteMany({
      where: {
        OR: locks
      }
    }),
    prisma.loginAttempt.create({
      data: {
        email,
        ipAddress,
        userAgent,
        success: true,
        reason: "login_success",
        userId,
        role,
        path
      }
    })
  ]);
}
