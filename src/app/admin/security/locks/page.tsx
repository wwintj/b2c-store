import Link from "next/link";
import { Prisma } from "@prisma/client";
import { AdminShell } from "@/components/admin-shell";
import { SystemSecuritySubnav } from "@/components/admin/system-security-subnav";
import { UnlockLoginLockButton } from "@/components/admin/unlock-login-lock-button";
import { Button } from "@/components/ui/button";
import { adminTimeZoneDescription, formatAdminDate, getAdminTimeZone } from "@/lib/admin/admin-time";
import { buildAdminPageHref, clampAdminPage, parseAdminPage, parseAdminPageSize } from "@/lib/admin/pagination";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";

function first(value: string | string[] | undefined) { return Array.isArray(value) ? value[0] ?? "" : value ?? ""; }
const scopeLabels: Record<string, string> = { email: "Email", ip: "IP", email_ip: "Email + IP" };

export default async function LoginLocksPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireSuperAdmin("/admin/security/locks");
  const query = await searchParams;
  const scope = ["all", "email", "ip", "email_ip"].includes(first(query.type)) ? first(query.type) : "all";
  const status = ["active", "expired", "all"].includes(first(query.status)) ? first(query.status) : "active";
  const target = first(query.target).trim();
  const reason = first(query.reason).trim();
  const requestedPage = parseAdminPage(first(query.page));
  const pageSize = parseAdminPageSize(first(query.pageSize));
  const now = new Date();
  const where: Prisma.LoginLockWhereInput = {};
  if (scope !== "all") where.scope = scope;
  if (status === "active") where.lockedUntil = { gt: now };
  if (status === "expired") where.lockedUntil = { lte: now };
  if (target) where.key = { contains: target };
  if (reason) where.reason = { contains: reason };
  const total = await prisma.loginLock.count({ where });
  const { page, totalPages } = clampAdminPage(requestedPage, total, pageSize);
  const [locks, counts, timeZone] = await Promise.all([
    prisma.loginLock.findMany({ where, orderBy: { lockedUntil: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
    prisma.loginLock.groupBy({ by: ["scope"], where: { lockedUntil: { gt: now } }, _count: { _all: true } }),
    getAdminTimeZone()
  ]);
  const active = Object.fromEntries(counts.map((item) => [item.scope, item._count._all]));
  const href = (nextPage: number) => buildAdminPageHref("/admin/security/locks", { type: scope, status, target, reason, page: nextPage, pageSize });
  return (
    <AdminShell title="锁定管理" description={`查看并解除登录锁定，不会在页面加载时删除过期记录。${adminTimeZoneDescription(timeZone)}`} callbackUrl="/admin/security/locks">
      <div className="space-y-6">
        <SystemSecuritySubnav />
        <section className="grid gap-3 sm:grid-cols-3">{["email", "ip", "email_ip"].map((key) => <div key={key} className="rounded-lg border bg-card p-4"><p className="text-sm text-muted-foreground">有效 {scopeLabels[key]} 锁定</p><p className="mt-2 text-3xl font-semibold">{active[key] ?? 0}</p></div>)}</section>
        <form action="/admin/security/locks" className="grid gap-3 rounded-lg border bg-card p-4 md:grid-cols-5">
          <label className="text-sm">类型<select name="type" defaultValue={scope} className="mt-1 h-10 w-full rounded-md border bg-background px-3"><option value="all">全部</option><option value="email">Email</option><option value="ip">IP</option><option value="email_ip">Email + IP</option></select></label>
          <label className="text-sm">状态<select name="status" defaultValue={status} className="mt-1 h-10 w-full rounded-md border bg-background px-3"><option value="active">有效</option><option value="expired">已过期</option><option value="all">全部</option></select></label>
          <label className="text-sm">锁定对象<input name="target" defaultValue={target} className="mt-1 h-10 w-full rounded-md border bg-background px-3" /></label>
          <label className="text-sm">原因<input name="reason" defaultValue={reason} className="mt-1 h-10 w-full rounded-md border bg-background px-3" /></label>
          <label className="text-sm">每页<select name="pageSize" defaultValue={pageSize} className="mt-1 h-10 w-full rounded-md border bg-background px-3"><option>20</option><option>50</option><option>100</option></select></label>
          <div className="flex gap-2 md:col-span-5"><Button type="submit">筛选</Button><Button asChild variant="outline"><Link href="/admin/security/locks">清除</Link></Button></div>
        </form>
        <section className="space-y-3"><div><h2 className="text-xl font-semibold">锁定列表</h2><p className="text-sm text-muted-foreground">匹配 {total} 条，第 {page} / {totalPages} 页</p></div><div className="overflow-x-auto rounded-lg border"><table className="w-full min-w-[880px] text-left text-sm"><thead className="bg-muted/50"><tr>{["类型", "锁定对象", "原因", "到期时间", "创建时间", "操作"].map((label) => <th key={label} className="px-3 py-2 font-medium">{label}</th>)}</tr></thead><tbody>{locks.length ? locks.map((lock) => <tr key={lock.id} className="border-t"><td className="px-3 py-3">{scopeLabels[lock.scope] ?? lock.scope}</td><td className="px-3 py-3">{lock.key}</td><td className="px-3 py-3">{lock.reason || "-"}</td><td className="px-3 py-3">{formatAdminDate(lock.lockedUntil, timeZone, true)}</td><td className="px-3 py-3">{formatAdminDate(lock.createdAt, timeZone, true)}</td><td className="px-3 py-3">{lock.lockedUntil > now ? <UnlockLoginLockButton id={lock.id} /> : <span className="text-muted-foreground">已过期</span>}</td></tr>) : <tr><td colSpan={6} className="px-3 py-8 text-center text-muted-foreground">暂无符合条件的锁定</td></tr>}</tbody></table></div>
          <div className="flex items-center justify-between"><Button asChild variant="outline" size="sm" className={page <= 1 ? "pointer-events-none opacity-50" : ""}><Link href={href(Math.max(1, page - 1))}>上一页</Link></Button><span className="text-sm text-muted-foreground">第 {page} / {totalPages} 页</span><Button asChild variant="outline" size="sm" className={page >= totalPages ? "pointer-events-none opacity-50" : ""}><Link href={href(Math.min(totalPages, page + 1))}>下一页</Link></Button></div>
        </section>
        <section className="rounded-lg border bg-muted/30 p-4 text-sm text-muted-foreground"><h2 className="font-medium text-foreground">锁定说明</h2><p className="mt-2">Email 锁定针对账户，IP 锁定针对来源地址，Email + IP 锁定针对特定组合。解除锁定会写入高风险操作日志。</p></section>
      </div>
    </AdminShell>
  );
}
