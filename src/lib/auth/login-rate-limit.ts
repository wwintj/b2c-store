import { type Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const minute = 60 * 1000;

const rules = {
  ip: {
    windowMs: 10 * minute,
    threshold: 10,
    lockMs: 15 * minute
  },
  emailIp: {
    windowMs: 15 * minute,
    threshold: 5,
    lockMs: 15 * minute
  },
  email: {
    windowMs: 30 * minute,
    threshold: 8,
    lockMs: 30 * minute
  }
};

type FailureReason =
  | "missing_credentials"
  | "locked_ip"
  | "locked_email_ip"
  | "locked_email"
  | "invalid_credentials";

function lockKeyForEmailIp(email: string, ipAddress: string) {
  return `${email}|${ipAddress}`;
}

function hasKnownIp(ipAddress: string) {
  return ipAddress !== "unknown";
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

export async function recordLoginFailure({
  email,
  ipAddress,
  userAgent,
  reason
}: {
  email: string;
  ipAddress: string;
  userAgent: string | null;
  reason: FailureReason;
}) {
  const now = new Date();

  await prisma.loginAttempt.create({
    data: {
      email,
      ipAddress,
      userAgent,
      success: false,
      reason
    }
  });

  const [ipFailures, emailIpFailures, emailFailures] = await Promise.all([
    prisma.loginAttempt.count({
      where: {
        ipAddress,
        success: false,
        createdAt: {
          gte: new Date(now.getTime() - rules.ip.windowMs)
        }
      }
    }),
    prisma.loginAttempt.count({
      where: {
        email,
        ipAddress,
        success: false,
        createdAt: {
          gte: new Date(now.getTime() - rules.emailIp.windowMs)
        }
      }
    }),
    prisma.loginAttempt.count({
      where: {
        email,
        success: false,
        createdAt: {
          gte: new Date(now.getTime() - rules.email.windowMs)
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

  if (emailFailures >= rules.email.threshold) {
    await upsertLock(
      "email",
      email,
      new Date(now.getTime() + rules.email.lockMs),
      "too_many_email_failures"
    );
  }
}

export async function recordLoginSuccess({
  email,
  ipAddress,
  userAgent
}: {
  email: string;
  ipAddress: string;
  userAgent: string | null;
}) {
  const locks = lockScopes(email, ipAddress);
  const failureCleanupConditions: Prisma.LoginAttemptWhereInput[] = [
    {
      email
    },
    {
      email,
      ipAddress
    }
  ];

  if (hasKnownIp(ipAddress)) {
    failureCleanupConditions.push({
      ipAddress
    });
  }

  await prisma.$transaction([
    prisma.loginAttempt.deleteMany({
      where: {
        success: false,
        OR: failureCleanupConditions
      }
    }),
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
        reason: "login_success"
      }
    })
  ]);
}
