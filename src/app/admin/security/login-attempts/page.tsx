import { Prisma } from "@prisma/client";
import { AdminShell } from "@/components/admin-shell";
import { UnlockLoginLockButton } from "@/components/admin/unlock-login-lock-button";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";

const blockedReasons = ["locked_ip", "locked_email_ip", "locked_email"];

const statusLabels = {
  all: "全部",
  success: "成功",
  failed: "失敗",
  blocked: "被攔截"
};

const rangeLabels = {
  "24h": "最近 24 小時",
  "7d": "最近 7 天",
  "30d": "最近 30 天"
};

const reasonLabels: Record<string, string> = {
  login_success: "登入成功",
  missing_credentials: "缺少登入資料",
  invalid_credentials: "登入資料不正確",
  locked_ip: "IP 已被鎖定",
  locked_email_ip: "Email + IP 已被鎖定",
  locked_email: "Email 已被鎖定",
  too_many_ip_failures: "IP 失敗次數過多",
  too_many_email_ip_failures: "Email + IP 失敗次數過多",
  too_many_email_failures: "Email 失敗次數過多",
  too_many_admin_email_failures: "管理員 Email 失敗次數過多"
};

const lockScopeLabels: Record<string, string> = {
  email: "Email",
  ip: "IP",
  email_ip: "Email + IP"
};

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("zh-TW", {
    dateStyle: "short",
    timeStyle: "medium",
    timeZone: "UTC"
  }).format(date);
}

function truncate(value: string | null, maxLength = 120) {
  if (!value) {
    return "-";
  }

  return value.length > maxLength ? `${value.slice(0, maxLength)}...` : value;
}

function normalize(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function rangeStart(range: string) {
  const now = Date.now();

  if (range === "7d") {
    return new Date(now - 7 * 24 * 60 * 60 * 1000);
  }

  if (range === "30d") {
    return new Date(now - 30 * 24 * 60 * 60 * 1000);
  }

  return new Date(now - 24 * 60 * 60 * 1000);
}

function attemptStatus(attempt: { success: boolean; reason: string | null }) {
  if (attempt.success) {
    return "成功";
  }

  return attempt.reason && blockedReasons.includes(attempt.reason) ? "被攔截" : "失敗";
}

function statCard(label: string, value: number, description: string) {
  return (
    <div className="rounded-xl border bg-card p-4 shadow-sm">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-2 text-3xl font-semibold">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{description}</p>
    </div>
  );
}

export default async function LoginAttemptsPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireSuperAdmin("/admin/security/login-attempts");

  const query = await searchParams;
  const status = normalize(query.status) || "all";
  const range = normalize(query.range) || "24h";
  const email = normalize(query.email).trim();
  const ipAddress = normalize(query.ip).trim();
  const now = new Date();
  const since = rangeStart(range);

  const where: Prisma.LoginAttemptWhereInput = {
    createdAt: {
      gte: since
    }
  };

  if (status === "success") {
    where.success = true;
  } else if (status === "failed") {
    where.success = false;
    where.NOT = {
      reason: {
        in: blockedReasons
      }
    };
  } else if (status === "blocked") {
    where.success = false;
    where.reason = {
      in: blockedReasons
    };
  }

  if (email) {
    where.email = {
      contains: email
    };
  }

  if (ipAddress) {
    where.ipAddress = {
      contains: ipAddress
    };
  }

  const last24Hours = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [
    attempts,
    locks,
    success24h,
    failed24h,
    lockedEmailCount,
    lockedIpCount
  ] = await Promise.all([
    prisma.loginAttempt.findMany({
      where,
      orderBy: {
        createdAt: "desc"
      },
      take: 100
    }),
    prisma.loginLock.findMany({
      where: {
        lockedUntil: {
          gt: now
        }
      },
      orderBy: {
        lockedUntil: "desc"
      },
      take: 100
    }),
    prisma.loginAttempt.count({
      where: {
        success: true,
        createdAt: {
          gte: last24Hours
        }
      }
    }),
    prisma.loginAttempt.count({
      where: {
        success: false,
        reason: {
          notIn: blockedReasons
        },
        createdAt: {
          gte: last24Hours
        }
      }
    }),
    prisma.loginLock.count({
      where: {
        scope: "email",
        lockedUntil: {
          gt: now
        }
      }
    }),
    prisma.loginLock.count({
      where: {
        scope: "ip",
        lockedUntil: {
          gt: now
        }
      }
    })
  ]);

  return (
    <AdminShell
      title="登入安全"
      description="查看登入成功、失敗、被鎖定攔截記錄，並手動解除目前有效的 Email / IP 鎖定。"
      callbackUrl="/admin/security/login-attempts"
    >
      <div className="space-y-8">
        <section className="grid gap-4 md:grid-cols-4">
          {statCard("24 小時成功登入", success24h, "最近 24 小時 credentials 登入成功次數")}
          {statCard("24 小時登入失敗", failed24h, "不包含已鎖定期間的 blocked 嘗試")}
          {statCard("目前鎖定 Email", lockedEmailCount, "仍在有效期內的 Email 鎖定")}
          {statCard("目前鎖定 IP", lockedIpCount, "仍在有效期內的 IP 鎖定")}
        </section>

        <section className="rounded-xl border bg-card p-4 shadow-sm">
          <form className="grid gap-4 md:grid-cols-[1fr_1fr_1fr_1fr_auto]" action="/admin/security/login-attempts">
            <label className="space-y-1 text-sm">
              <span className="text-muted-foreground">狀態</span>
              <select
                name="status"
                defaultValue={statusLabels[status as keyof typeof statusLabels] ? status : "all"}
                className="h-10 w-full rounded-md border bg-background px-3"
              >
                {Object.entries(statusLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-muted-foreground">時間範圍</span>
              <select
                name="range"
                defaultValue={rangeLabels[range as keyof typeof rangeLabels] ? range : "24h"}
                className="h-10 w-full rounded-md border bg-background px-3"
              >
                {Object.entries(rangeLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-muted-foreground">Email 搜尋</span>
              <input
                name="email"
                defaultValue={email}
                placeholder="example@domain.com"
                className="h-10 w-full rounded-md border bg-background px-3"
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-muted-foreground">IP 搜尋</span>
              <input
                name="ip"
                defaultValue={ipAddress}
                placeholder="192.0.2.1"
                className="h-10 w-full rounded-md border bg-background px-3"
              />
            </label>
            <button
              type="submit"
              className="self-end rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              篩選
            </button>
          </form>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">登入嘗試記錄</h2>
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full min-w-[1120px] text-left text-sm">
              <thead className="bg-muted text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">時間</th>
                  <th className="px-3 py-2 font-medium">Email</th>
                  <th className="px-3 py-2 font-medium">IP</th>
                  <th className="px-3 py-2 font-medium">狀態</th>
                  <th className="px-3 py-2 font-medium">原因</th>
                  <th className="px-3 py-2 font-medium">User ID</th>
                  <th className="px-3 py-2 font-medium">角色</th>
                  <th className="px-3 py-2 font-medium">路徑</th>
                  <th className="px-3 py-2 font-medium">User Agent</th>
                </tr>
              </thead>
              <tbody>
                {attempts.length ? (
                  attempts.map((attempt) => (
                    <tr key={attempt.id} className="border-t align-top">
                      <td className="px-3 py-2">{formatDate(attempt.createdAt)}</td>
                      <td className="px-3 py-2">{attempt.email || "-"}</td>
                      <td className="px-3 py-2">{attempt.ipAddress}</td>
                      <td className="px-3 py-2">{attemptStatus(attempt)}</td>
                      <td className="px-3 py-2">
                        {attempt.reason ? reasonLabels[attempt.reason] ?? attempt.reason : "-"}
                      </td>
                      <td className="px-3 py-2">{attempt.userId || "-"}</td>
                      <td className="px-3 py-2">{attempt.role || "-"}</td>
                      <td className="px-3 py-2">{attempt.path || "-"}</td>
                      <td className="px-3 py-2">{truncate(attempt.userAgent)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={9} className="px-3 py-6 text-center text-muted-foreground">
                      暫無符合條件的登入記錄
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">目前鎖定列表</h2>
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="bg-muted text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">類型</th>
                  <th className="px-3 py-2 font-medium">鎖定對象</th>
                  <th className="px-3 py-2 font-medium">原因</th>
                  <th className="px-3 py-2 font-medium">鎖定到期</th>
                  <th className="px-3 py-2 font-medium">建立時間</th>
                  <th className="px-3 py-2 font-medium">操作</th>
                </tr>
              </thead>
              <tbody>
                {locks.length ? (
                  locks.map((lock) => (
                    <tr key={lock.id} className="border-t align-middle">
                      <td className="px-3 py-2">{lockScopeLabels[lock.scope] ?? lock.scope}</td>
                      <td className="px-3 py-2">{lock.key}</td>
                      <td className="px-3 py-2">
                        {lock.reason ? reasonLabels[lock.reason] ?? lock.reason : "-"}
                      </td>
                      <td className="px-3 py-2">{formatDate(lock.lockedUntil)}</td>
                      <td className="px-3 py-2">{formatDate(lock.createdAt)}</td>
                      <td className="px-3 py-2">
                        <UnlockLoginLockButton id={lock.id} />
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="px-3 py-6 text-center text-muted-foreground">
                      目前沒有有效鎖定
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
