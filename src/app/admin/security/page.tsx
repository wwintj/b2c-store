import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { SystemSecuritySubnav } from "@/components/admin/system-security-subnav";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { adminTimeZoneDescription, getAdminTimeZone } from "@/lib/admin/admin-time";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { loginSecurityRules } from "@/lib/auth/login-rate-limit";
import { passwordPolicy } from "@/lib/auth/password-policy";
import { prisma } from "@/lib/prisma";

function stat(label: string, value: number, detail: string) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="mt-2 text-3xl font-semibold">{value}</p>
        <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
      </CardContent>
    </Card>
  );
}

export default async function SecurityCenterPage() {
  await requireSuperAdmin("/admin/security");
  const now = new Date();
  const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const blockedReasons = ["locked_ip", "locked_email_ip", "locked_email"];
  const [successes, failures, blocked, activeLocks, activeAdminUsers, adminFailures, ipFailures, timeZone] = await Promise.all([
    prisma.loginAttempt.count({ where: { success: true, createdAt: { gte: since } } }),
    prisma.loginAttempt.count({ where: { success: false, reason: { notIn: blockedReasons }, createdAt: { gte: since } } }),
    prisma.loginAttempt.count({ where: { success: false, reason: { in: blockedReasons }, createdAt: { gte: since } } }),
    prisma.loginLock.findMany({ where: { lockedUntil: { gt: now } }, select: { scope: true, key: true } }),
    prisma.user.findMany({ where: { role: "super_admin", status: "active" }, select: { email: true } }),
    prisma.loginAttempt.groupBy({
      by: ["email"],
      where: { role: "super_admin", success: false, createdAt: { gte: since }, email: { not: null } },
      _count: { _all: true },
      orderBy: { _count: { email: "desc" } },
      take: 5
    }),
    prisma.loginAttempt.groupBy({
      by: ["ipAddress"],
      where: { success: false, createdAt: { gte: since } },
      _count: { _all: true },
      orderBy: { _count: { ipAddress: "desc" } },
      take: 5
    }),
    getAdminTimeZone()
  ]);
  const lockCounts = activeLocks.reduce<Record<string, number>>((counts, lock) => {
    counts[lock.scope] = (counts[lock.scope] ?? 0) + 1;
    return counts;
  }, {});
  const activeAdminEmails = new Set(activeAdminUsers.map((user) => user.email));
  const activeAdmins = activeAdminUsers.length;
  const adminEmailLocks = activeLocks.filter((lock) => lock.scope === "email" && activeAdminEmails.has(lock.key)).length;
  const adminEmailIpLocks = activeLocks.filter((lock) => lock.scope === "email_ip" && activeAdminUsers.some((user) => lock.key.startsWith(`${user.email}|`))).length;
  const issues = [
    adminEmailLocks ? `${adminEmailLocks} 个管理员 Email 锁定仍有效` : null,
    adminEmailIpLocks ? `${adminEmailIpLocks} 个管理员 Email + IP 锁定仍有效` : null,
    activeAdmins === 1 ? "当前只有 1 个启用中的超级管理员，请确保有可靠的恢复方案。" : null,
    adminFailures.some((item) => item._count._all >= 3) ? "24 小时内存在管理员邮箱的重复登录失败。" : null,
    ipFailures.some((item) => item._count._all >= 5) ? "24 小时内存在同一 IP 的密集登录失败。" : null
  ].filter(Boolean) as string[];

  return (
    <AdminShell title="安全中心" description={`集中查看登录风险、锁定状态与当前安全策略。${adminTimeZoneDescription(timeZone)}`} callbackUrl="/admin/security">
      <div className="space-y-6">
        <SystemSecuritySubnav />
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stat("24 小时登录成功", successes, "凭据登录成功次数")}
          {stat("24 小时登录失败", failures, "不含锁定拦截")}
          {stat("24 小时被拦截", blocked, "锁定期间被拒绝的请求")}
          {stat("启用管理员", activeAdmins, "active super_admin")}
        </section>

        <section className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>需要立即关注</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              {issues.length ? issues.map((issue) => <p key={issue} className="rounded-md border border-amber-200 bg-amber-50 p-3 text-amber-900">{issue}</p>) : <p className="text-muted-foreground">当前未发现需要立即处理的安全信号。</p>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>有效锁定摘要</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-3 gap-3 text-center text-sm">
              <div><p className="text-2xl font-semibold">{lockCounts.email ?? 0}</p><p className="text-muted-foreground">Email</p></div>
              <div><p className="text-2xl font-semibold">{lockCounts.ip ?? 0}</p><p className="text-muted-foreground">IP</p></div>
              <div><p className="text-2xl font-semibold">{lockCounts.email_ip ?? 0}</p><p className="text-muted-foreground">Email + IP</p></div>
            </CardContent>
          </Card>
        </section>

        <section className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>24 小时可疑登录摘要</CardTitle></CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div><p className="font-medium">管理员邮箱失败次数</p>{adminFailures.length ? adminFailures.map((item) => <p key={item.email} className="mt-1 text-muted-foreground">{item.email}：{item._count._all}</p>) : <p className="mt-1 text-muted-foreground">暂无</p>}</div>
              <div><p className="font-medium">来源 IP 失败次数</p>{ipFailures.length ? ipFailures.map((item) => <p key={item.ipAddress} className="mt-1 text-muted-foreground">{item.ipAddress}：{item._count._all}</p>) : <p className="mt-1 text-muted-foreground">暂无</p>}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>当前安全策略（只读）</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <p>密码长度：{passwordPolicy.minLength}–{passwordPolicy.maxLength} 个字符，禁止纯空格和常见弱密码。</p>
              <p>普通账户 Email：{loginSecurityRules.email.windowMs / 60000} 分钟内 {loginSecurityRules.email.threshold} 次失败，锁定 {loginSecurityRules.email.lockMs / 60000} 分钟。</p>
              <p>管理员 Email：{loginSecurityRules.adminEmail.windowMs / 60000} 分钟内 {loginSecurityRules.adminEmail.threshold} 次失败，锁定 {loginSecurityRules.adminEmail.lockMs / 60000} 分钟。</p>
              <p>Email + IP：{loginSecurityRules.emailIp.windowMs / 60000} 分钟内 {loginSecurityRules.emailIp.threshold} 次失败，锁定 {loginSecurityRules.emailIp.lockMs / 60000} 分钟。</p>
              <p>IP：{loginSecurityRules.ip.windowMs / 60000} 分钟内 {loginSecurityRules.ip.threshold} 次失败，锁定 {loginSecurityRules.ip.lockMs / 60000} 分钟。</p>
            </CardContent>
          </Card>
        </section>

        <Card>
          <CardHeader><CardTitle>快捷操作</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button asChild><Link href="/admin/security/login-attempts">查看登录活动</Link></Button>
            <Button asChild variant="outline"><Link href="/admin/security/locks">管理登录锁定</Link></Button>
            <Button asChild variant="outline"><Link href="/admin/change-password">修改我的密码</Link></Button>
            <Button asChild variant="outline"><Link href="/admin/audit-logs?risk=high&range=7d">查看高风险操作</Link></Button>
          </CardContent>
        </Card>
      </div>
    </AdminShell>
  );
}
