import Link from "next/link";
import { Prisma } from "@prisma/client";
import { AdminShell } from "@/components/admin-shell";
import { SystemSecuritySubnav } from "@/components/admin/system-security-subnav";
import { Button } from "@/components/ui/button";
import { adminTimeZoneDescription, formatAdminDate, getAdminTimeZone } from "@/lib/admin/admin-time";
import { buildAdminPageHref, clampAdminPage, parseAdminPage, parseAdminPageSize } from "@/lib/admin/pagination";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";

const blockedReasons = ["locked_ip", "locked_email_ip", "locked_email"];
const ranges = { "24h": 1, "7d": 7, "30d": 30, "90d": 90, "180d": 180 } as const;
const reasonLabels: Record<string, string> = {
  login_success: "登录成功", missing_credentials: "缺少登录资料", invalid_credentials: "登录资料不正确",
  locked_ip: "IP 已被锁定", locked_email_ip: "Email + IP 已被锁定", locked_email: "Email 已被锁定"
};

function first(value: string | string[] | undefined) { return Array.isArray(value) ? value[0] ?? "" : value ?? ""; }
function rangeStart(range: string) { return new Date(Date.now() - (ranges[range as keyof typeof ranges] ?? 1) * 86400000); }
function statusLabel(success: boolean, reason: string | null) { return success ? "成功" : reason && blockedReasons.includes(reason) ? "被拦截" : "失败"; }

export default async function LoginAttemptsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireSuperAdmin("/admin/security/login-attempts");
  const query = await searchParams;
  const status = ["all", "success", "failed", "blocked"].includes(first(query.status)) ? first(query.status) : "all";
  const range = Object.hasOwn(ranges, first(query.range)) ? first(query.range) : "24h";
  const email = first(query.email).trim();
  const ip = first(query.ip).trim();
  const role = ["all", "super_admin", "customer"].includes(first(query.role)) ? first(query.role) : "all";
  const requestedPage = parseAdminPage(first(query.page));
  const pageSize = parseAdminPageSize(first(query.pageSize));
  const since = rangeStart(range);
  const where: Prisma.LoginAttemptWhereInput = { createdAt: { gte: since } };
  if (status === "success") where.success = true;
  if (status === "failed") { where.success = false; where.NOT = { reason: { in: blockedReasons } }; }
  if (status === "blocked") { where.success = false; where.reason = { in: blockedReasons }; }
  if (email) where.email = { contains: email };
  if (ip) where.ipAddress = { contains: ip };
  if (role !== "all") where.role = role;
  const total = await prisma.loginAttempt.count({ where });
  const { page, totalPages } = clampAdminPage(requestedPage, total, pageSize);
  const last24h = new Date(Date.now() - 86400000);
  const [attempts, success24h, failed24h, blocked24h, adminFailed24h, suspiciousIps, timeZone] = await Promise.all([
    prisma.loginAttempt.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
    prisma.loginAttempt.count({ where: { success: true, createdAt: { gte: last24h } } }),
    prisma.loginAttempt.count({ where: { success: false, reason: { notIn: blockedReasons }, createdAt: { gte: last24h } } }),
    prisma.loginAttempt.count({ where: { success: false, reason: { in: blockedReasons }, createdAt: { gte: last24h } } }),
    prisma.loginAttempt.count({ where: { success: false, role: "super_admin", createdAt: { gte: last24h } } }),
    prisma.loginAttempt.groupBy({ by: ["ipAddress"], where: { success: false, createdAt: { gte: since } }, _count: { _all: true }, orderBy: { _count: { ipAddress: "desc" } }, take: 5 }),
    getAdminTimeZone()
  ]);
  const href = (nextPage: number) => buildAdminPageHref("/admin/security/login-attempts", { status, range, email, ip, role, page: nextPage, pageSize });

  return (
    <AdminShell title="登录活动" description={`查看成功、失败与被锁定拦截的登录记录。${adminTimeZoneDescription(timeZone)}`} callbackUrl="/admin/security/login-attempts">
      <div className="space-y-6">
        <SystemSecuritySubnav />
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[["24 小时成功", success24h], ["24 小时失败", failed24h], ["24 小时拦截", blocked24h], ["管理员失败", adminFailed24h]].map(([label, value]) => <div key={String(label)} className="rounded-lg border bg-card p-4"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-3xl font-semibold">{value}</p></div>)}
        </section>
        <form action="/admin/security/login-attempts" className="grid gap-3 rounded-lg border bg-card p-4 md:grid-cols-3 xl:grid-cols-6">
          <label className="text-sm">状态<select name="status" defaultValue={status} className="mt-1 h-10 w-full rounded-md border bg-background px-3"><option value="all">全部</option><option value="success">成功</option><option value="failed">失败</option><option value="blocked">被拦截</option></select></label>
          <label className="text-sm">时间范围<select name="range" defaultValue={range} className="mt-1 h-10 w-full rounded-md border bg-background px-3">{Object.keys(ranges).map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
          <label className="text-sm">Email<input name="email" defaultValue={email} className="mt-1 h-10 w-full rounded-md border bg-background px-3" /></label>
          <label className="text-sm">IP<input name="ip" defaultValue={ip} className="mt-1 h-10 w-full rounded-md border bg-background px-3" /></label>
          <label className="text-sm">角色<select name="role" defaultValue={role} className="mt-1 h-10 w-full rounded-md border bg-background px-3"><option value="all">全部</option><option value="super_admin">管理员</option><option value="customer">客户</option></select></label>
          <label className="text-sm">每页<select name="pageSize" defaultValue={pageSize} className="mt-1 h-10 w-full rounded-md border bg-background px-3"><option>20</option><option>50</option><option>100</option></select></label>
          <div className="flex gap-2 md:col-span-3 xl:col-span-6"><Button type="submit">筛选</Button><Button asChild variant="outline"><Link href="/admin/security/login-attempts">清除</Link></Button></div>
        </form>
        <section className="rounded-lg border bg-card p-4"><h2 className="font-semibold">可疑来源摘要</h2><div className="mt-3 flex flex-wrap gap-2 text-sm">{suspiciousIps.map((item) => <span key={item.ipAddress} className="rounded-full bg-muted px-3 py-1">{item.ipAddress}：{item._count._all} 次失败</span>)}</div></section>
        <section className="space-y-3"><div className="flex flex-wrap items-end justify-between gap-2"><div><h2 className="text-xl font-semibold">登录记录</h2><p className="text-sm text-muted-foreground">匹配 {total} 条，第 {page} / {totalPages} 页</p></div></div>
          <div className="overflow-x-auto rounded-lg border"><table className="w-full min-w-[920px] text-left text-sm"><thead className="bg-muted/50"><tr>{["时间", "账户", "IP", "结果", "原因", "角色", "详情"].map((label) => <th key={label} className="px-3 py-2 font-medium">{label}</th>)}</tr></thead><tbody>
            {attempts.length ? attempts.map((item) => <tr key={item.id} className="border-t align-top"><td className="px-3 py-3">{formatAdminDate(item.createdAt, timeZone, true)}</td><td className="px-3 py-3">{item.email || "-"}</td><td className="px-3 py-3">{item.ipAddress}</td><td className="px-3 py-3">{statusLabel(item.success, item.reason)}</td><td className="px-3 py-3">{item.reason ? reasonLabels[item.reason] ?? item.reason : "-"}</td><td className="px-3 py-3">{item.role === "super_admin" ? "管理员" : item.role === "customer" ? "客户" : "-"}</td><td className="px-3 py-3"><details><summary className="cursor-pointer text-primary">查看</summary><dl className="mt-2 space-y-1 text-xs text-muted-foreground"><div>用户 ID：{item.userId || "-"}</div><div>路径：{item.path || "-"}</div><div className="max-w-sm break-words">User Agent：{item.userAgent || "-"}</div><div>原始原因：{item.reason || "-"}</div></dl></details></td></tr>) : <tr><td colSpan={7} className="px-3 py-8 text-center text-muted-foreground">暂无符合条件的记录</td></tr>}
          </tbody></table></div>
          <div className="flex items-center justify-between"><Button asChild variant="outline" size="sm" className={page <= 1 ? "pointer-events-none opacity-50" : ""}><Link href={href(Math.max(1, page - 1))}>上一页</Link></Button><span className="text-sm text-muted-foreground">第 {page} / {totalPages} 页</span><Button asChild variant="outline" size="sm" className={page >= totalPages ? "pointer-events-none opacity-50" : ""}><Link href={href(Math.min(totalPages, page + 1))}>下一页</Link></Button></div>
        </section>
      </div>
    </AdminShell>
  );
}
