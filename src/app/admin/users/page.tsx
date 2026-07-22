import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import { AdminShell } from "@/components/admin-shell";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import { adminTimeZoneDescription, formatAdminDate, getAdminTimeZone } from "@/lib/admin/admin-time";
import { buildAdminPageHref, clampAdminPage, parseAdminPage, parseAdminPageSize } from "@/lib/admin/pagination";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";

function first(value: string | string[] | undefined) { return Array.isArray(value) ? value[0] ?? "" : value ?? ""; }
function roleLabel(role: string) { return role === "super_admin" ? "超级管理员" : "客户"; }

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  noStore();
  await requireSuperAdmin("/admin/users");
  const query = await searchParams;
  const view = ["admins", "customers", "disabled"].includes(first(query.view)) ? first(query.view) : "admins";
  const keyword = first(query.q).trim();
  const status = ["all", "active", "disabled"].includes(first(query.status)) ? first(query.status) : "all";
  const requestedPage = parseAdminPage(first(query.page));
  const pageSize = parseAdminPageSize(first(query.pageSize));
  const where: Prisma.UserWhereInput = view === "admins"
    ? { role: "super_admin" }
    : view === "customers" ? { role: "customer" } : { status: "disabled" };
  if (view !== "disabled" && status !== "all") where.status = status as "active" | "disabled";
  if (keyword) where.OR = [{ email: { contains: keyword } }, { name: { contains: keyword } }];

  const [total, adminTotal, activeAdmins, customerTotal, disabledTotal, timeZone] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.count({ where: { role: "super_admin" } }),
    prisma.user.count({ where: { role: "super_admin", status: "active" } }),
    prisma.user.count({ where: { role: "customer" } }),
    prisma.user.count({ where: { status: "disabled" } }),
    getAdminTimeZone()
  ]);
  const { page, totalPages } = clampAdminPage(requestedPage, total, pageSize);
  const users = await prisma.user.findMany({
    where,
    select: { id: true, email: true, name: true, role: true, status: true, emailVerifiedAt: true, passwordHash: true, accounts: { select: { provider: true } }, createdAt: true },
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * pageSize,
    take: pageSize
  });
  const lastLogins = users.length ? await prisma.loginAttempt.groupBy({
    by: ["userId"],
    where: { userId: { in: users.map((user) => user.id) }, success: true },
    _max: { createdAt: true }
  }) : [];
  const lastLoginByUser = new Map(lastLogins.map((item) => [item.userId, item._max.createdAt]));
  const href = (values: Record<string, string | number | undefined>) => buildAdminPageHref("/admin/users", { view, q: keyword, status, pageSize, ...values });
  const savedMessage = first(query.saved) === "deleted" ? "账户已永久删除。" : "";
  const errorMessage = first(query.error) === "not_found" ? "账户不存在。" : first(query.error) ? "操作失败，请检查后重试。" : "";

  return (
    <AdminShell title="账户与权限" description={`管理后台管理员、客户登录账户与停用账户。客户订单和询盘详情请前往“客户管理”。${adminTimeZoneDescription(timeZone)}`} callbackUrl="/admin/users">
      <div className="space-y-6">
        <AdminToast type={errorMessage ? "error" : "success"} message={errorMessage || savedMessage} clearQueryParams={["saved", "error"]} />
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[["管理员总数", adminTotal], ["启用管理员", activeAdmins], ["客户登录账户", customerTotal], ["已停用账户", disabledTotal]].map(([label, value]) => <div key={String(label)} className="rounded-lg border bg-card p-4"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-3xl font-semibold">{value}</p></div>)}</section>
        <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex flex-wrap gap-2">{[["admins", "管理员账户"], ["customers", "客户登录账户"], ["disabled", "已停用账户"]].map(([value, label]) => <Button key={value} asChild variant={view === value ? "default" : "outline"}><Link href={href({ view: value, page: 1 })}>{label}</Link></Button>)}</div><Button asChild><Link href="/admin/users/new">新增账户</Link></Button></div>
        <form action="/admin/users" className="grid gap-3 rounded-lg border bg-card p-4 md:grid-cols-[minmax(220px,1fr)_180px_140px_auto] md:items-end">
          <input type="hidden" name="view" value={view} />
          <label className="text-sm">搜索姓名或 Email<input name="q" defaultValue={keyword} className="mt-1 h-10 w-full rounded-md border bg-background px-3" /></label>
          {view !== "disabled" ? <label className="text-sm">账户状态<select name="status" defaultValue={status} className="mt-1 h-10 w-full rounded-md border bg-background px-3"><option value="all">全部</option><option value="active">启用</option><option value="disabled">停用</option></select></label> : <input type="hidden" name="status" value="disabled" />}
          <label className="text-sm">每页<select name="pageSize" defaultValue={pageSize} className="mt-1 h-10 w-full rounded-md border bg-background px-3"><option>20</option><option>50</option><option>100</option></select></label>
          <div className="flex gap-2"><Button type="submit">筛选</Button><Button asChild variant="outline"><Link href={`/admin/users?view=${view}`}>清除</Link></Button></div>
        </form>
        <section className="space-y-3"><p className="text-sm text-muted-foreground">匹配账户 {total} 个，第 {page} / {totalPages} 页</p><div className="overflow-x-auto rounded-lg border"><table className="w-full min-w-[1120px] text-left text-sm"><thead className="bg-muted/50"><tr>{["账户", "Email", "角色", "状态", "邮箱验证", "登录方式", "最近登录", "注册时间", "操作"].map((label) => <th key={label} className="px-3 py-2 font-medium">{label}</th>)}</tr></thead><tbody>
          {users.length ? users.map((user) => <tr key={user.id} className="border-t"><td className="px-3 py-3">{user.name || "未设置姓名"}</td><td className="px-3 py-3">{user.email}</td><td className="px-3 py-3">{roleLabel(user.role)}</td><td className="px-3 py-3">{user.status === "active" ? "启用" : "停用"}</td><td className="px-3 py-3">{user.emailVerifiedAt ? "已验证" : "未验证"}</td><td className="px-3 py-3">{[user.passwordHash ? "密码" : null, ...user.accounts.map((account) => account.provider)].filter(Boolean).join("、") || "未配置"}</td><td className="px-3 py-3">{lastLoginByUser.get(user.id) ? formatAdminDate(lastLoginByUser.get(user.id)!, timeZone) : "暂无"}</td><td className="px-3 py-3">{formatAdminDate(user.createdAt, timeZone)}</td><td className="px-3 py-3"><div className="flex flex-nowrap gap-2"><Button asChild size="sm" variant="outline"><Link href={`/admin/users/${user.id}`}>账户详情</Link></Button>{user.role === "customer" ? <Button asChild size="sm" variant="ghost"><Link href={`/admin/customers/${encodeURIComponent(user.email)}`}>客户资料</Link></Button> : null}</div></td></tr>) : <tr><td colSpan={9} className="px-3 py-8 text-center text-muted-foreground">暂无符合条件的账户</td></tr>}
        </tbody></table></div><div className="flex items-center justify-between"><Button asChild variant="outline" size="sm" className={page <= 1 ? "pointer-events-none opacity-50" : ""}><Link href={href({ page: Math.max(1, page - 1) })}>上一页</Link></Button><span className="text-sm text-muted-foreground">第 {page} / {totalPages} 页</span><Button asChild variant="outline" size="sm" className={page >= totalPages ? "pointer-events-none opacity-50" : ""}><Link href={href({ page: Math.min(totalPages, page + 1) })}>下一页</Link></Button></div></section>
      </div>
    </AdminShell>
  );
}
