import { AdminShell } from "@/components/admin-shell";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";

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

export default async function LoginAttemptsPage() {
  await requireSuperAdmin("/admin/security/login-attempts");

  const now = new Date();
  const [attempts, locks] = await Promise.all([
    prisma.loginAttempt.findMany({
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
    })
  ]);

  return (
    <AdminShell
      title="登入安全"
      description="查看最近登入嘗試和目前有效鎖定記錄。"
      callbackUrl="/admin/security/login-attempts"
    >
      <div className="space-y-8">
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">最近登入嘗試</h2>
          <div className="overflow-x-auto rounded-md border">
            <table className="min-w-[920px] w-full text-left text-sm">
              <thead className="bg-muted text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">時間</th>
                  <th className="px-3 py-2 font-medium">電子郵件</th>
                  <th className="px-3 py-2 font-medium">IP 位址</th>
                  <th className="px-3 py-2 font-medium">User Agent</th>
                  <th className="px-3 py-2 font-medium">是否成功</th>
                  <th className="px-3 py-2 font-medium">失敗原因</th>
                </tr>
              </thead>
              <tbody>
                {attempts.length ? (
                  attempts.map((attempt) => (
                    <tr key={attempt.id} className="border-t">
                      <td className="px-3 py-2">{formatDate(attempt.createdAt)}</td>
                      <td className="px-3 py-2">{attempt.email || "-"}</td>
                      <td className="px-3 py-2">{attempt.ipAddress}</td>
                      <td className="px-3 py-2">{truncate(attempt.userAgent)}</td>
                      <td className="px-3 py-2">{attempt.success ? "成功" : "失敗"}</td>
                      <td className="px-3 py-2">{attempt.reason || "-"}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="px-3 py-6 text-center text-muted-foreground">
                      暫無記錄
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">目前鎖定記錄</h2>
          <div className="overflow-x-auto rounded-md border">
            <table className="min-w-[760px] w-full text-left text-sm">
              <thead className="bg-muted text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">鎖定範圍</th>
                  <th className="px-3 py-2 font-medium">鎖定 key</th>
                  <th className="px-3 py-2 font-medium">原因</th>
                  <th className="px-3 py-2 font-medium">鎖定到</th>
                  <th className="px-3 py-2 font-medium">建立時間</th>
                  <th className="px-3 py-2 font-medium">更新時間</th>
                </tr>
              </thead>
              <tbody>
                {locks.length ? (
                  locks.map((lock) => (
                    <tr key={lock.id} className="border-t">
                      <td className="px-3 py-2">{lock.scope}</td>
                      <td className="px-3 py-2">{lock.key}</td>
                      <td className="px-3 py-2">{lock.reason || "-"}</td>
                      <td className="px-3 py-2">{formatDate(lock.lockedUntil)}</td>
                      <td className="px-3 py-2">{formatDate(lock.createdAt)}</td>
                      <td className="px-3 py-2">{formatDate(lock.updatedAt)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="px-3 py-6 text-center text-muted-foreground">
                      暫無記錄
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
