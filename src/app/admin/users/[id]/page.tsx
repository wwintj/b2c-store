import Link from "next/link";
import { notFound } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  forceSignOutUser,
  permanentlyDeleteUser,
  resetUserPassword,
  unlockUserLoginLocks,
  updateUserAccess,
  updateUserProfile
} from "@/lib/admin/user-actions";
import { adminTimeZoneDescription, formatAdminDate, getAdminTimeZone } from "@/lib/admin/admin-time";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { passwordPolicy } from "@/lib/auth/password-policy";
import { prisma } from "@/lib/prisma";

const errorMessages: Record<string, string> = {
  invalid_fields: "请检查必填字段。", email_exists: "该 Email 已存在。", cannot_delete_self: "不能永久删除当前账户。",
  cannot_downgrade_self: "不能停用或降级当前登录的管理员。", last_super_admin: "必须至少保留一个启用中的超级管理员。",
  password_too_short: "密码至少需要 12 个字符。", password_too_long: "密码不能超过 128 个字符。", password_blank: "密码不能只包含空格。",
  password_weak: "该密码过于常见，请使用更安全的密码。", password_mismatch: "两次输入的密码不一致。",
  password_unchanged: "新密码不能与目标账户当前密码相同。",
  administrator_password_invalid: "当前管理员密码不正确。", use_own_password_page: "请通过安全中心的“我的密码”修改自己的密码。",
  confirmation_required: "角色或状态变更需要勾选确认。", confirmation_mismatch: "永久删除确认文本不正确。",
  business_history_exists: "该账户存在订单或业务历史，不能永久删除。请停用账户以保留审计与业务记录。",
  use_danger_zone: "永久删除必须通过详情页危险操作完成。"
};
const savedMessages: Record<string, string> = {
  created: "账户已创建。", profile: "基本资料已保存。", access: "角色与状态已保存，旧会话已失效。",
  password: "密码已重置，目标账户旧会话已失效。", signed_out: "已退出目标账户的所有设备。", unlocked: "已解除该账户的登录锁定。"
};

function row(label: string, value: React.ReactNode) { return <div><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 text-sm font-medium">{value || "-"}</dd></div>; }

export default async function AdminUserDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; saved?: string }> }) {
  noStore();
  const [session, { id }, query] = await Promise.all([requireSuperAdmin("/admin/users"), params, searchParams]);
  const now = new Date();
  const [user, timeZone] = await Promise.all([
    prisma.user.findUnique({
      where: { id },
      select: { id: true, email: true, emailVerifiedAt: true, name: true, image: true, passwordHash: true, authVersion: true, passwordChangedAt: true, role: true, status: true, locale: true, createdAt: true, updatedAt: true, accounts: { select: { id: true, provider: true, type: true } } }
    }),
    getAdminTimeZone()
  ]);
  if (!user) notFound();
  const [lastSuccess, lastFailure, locks, orders, redemptions, reviews, contacts, addresses] = await Promise.all([
    prisma.loginAttempt.findFirst({ where: { userId: id, success: true }, orderBy: { createdAt: "desc" } }),
    prisma.loginAttempt.findFirst({ where: { userId: id, success: false }, orderBy: { createdAt: "desc" } }),
    prisma.loginLock.findMany({ where: { lockedUntil: { gt: now }, OR: [{ scope: "email", key: user.email }, { scope: "email_ip", key: { startsWith: `${user.email}|` } }] }, select: { id: true, scope: true, lockedUntil: true } }),
    prisma.order.count({ where: { userId: id } }), prisma.couponRedemption.count({ where: { userId: id } }),
    prisma.productReview.count({ where: { userId: id } }), prisma.contactMessage.count({ where: { userId: id } }), prisma.userAddress.count({ where: { userId: id } })
  ]);
  const isSelf = user.id === session.user.id;
  const toastError = query.error ? errorMessages[query.error] ?? "操作失败，请稍后重试。" : "";
  const toastSuccess = query.saved ? savedMessages[query.saved] ?? "保存成功。" : "";

  return (
    <AdminShell title="账户详情" description={`分区管理账户资料、权限、安全与业务关联。${adminTimeZoneDescription(timeZone)}`} callbackUrl={`/admin/users/${id}`}>
      <div className="space-y-6">
        <AdminToast type={toastError ? "error" : "success"} message={toastError || toastSuccess} clearQueryParams={["saved", "error"]} />
        <Button asChild variant="outline"><Link href="/admin/users">返回账户与权限</Link></Button>

        <Card><CardHeader><CardTitle>账户摘要</CardTitle></CardHeader><CardContent><dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {row("姓名", user.name || "未设置")}{row("Email", user.email)}{row("角色", user.role === "super_admin" ? "超级管理员" : "客户")}{row("状态", user.status === "active" ? "启用" : "停用")}
          {row("邮箱验证", user.emailVerifiedAt ? formatAdminDate(user.emailVerifiedAt, timeZone) : "未验证")}{row("登录方式", [user.passwordHash ? "密码" : null, ...user.accounts.map((item) => item.provider)].filter(Boolean).join("、") || "未配置")}{row("注册时间", formatAdminDate(user.createdAt, timeZone))}{row("最近登录", lastSuccess ? formatAdminDate(lastSuccess.createdAt, timeZone) : "暂无")}
        </dl></CardContent></Card>

        <section className="grid gap-5 lg:grid-cols-2">
          <Card><CardHeader><CardTitle>基本资料</CardTitle></CardHeader><CardContent><form action={updateUserProfile} className="space-y-4"><input type="hidden" name="id" value={id} /><label className="block text-sm">姓名<input name="name" defaultValue={user.name || ""} className="mt-1 h-10 w-full rounded-md border bg-background px-3" /></label><label className="block text-sm">Email<input name="email" type="email" required defaultValue={user.email} className="mt-1 h-10 w-full rounded-md border bg-background px-3" /></label><p className="text-xs text-amber-700">修改登录邮箱后，新邮箱会变为未验证状态，目标账户需要重新验证；旧会话将失效。</p><Button type="submit">保存基本资料</Button></form></CardContent></Card>
          <Card><CardHeader><CardTitle>角色与状态</CardTitle></CardHeader><CardContent><form action={updateUserAccess} className="space-y-4"><input type="hidden" name="id" value={id} /><label className="block text-sm">角色<select name="role" defaultValue={user.role} className="mt-1 h-10 w-full rounded-md border bg-background px-3"><option value="customer">客户</option><option value="super_admin">超级管理员</option></select></label><label className="block text-sm">状态<select name="status" defaultValue={user.status} className="mt-1 h-10 w-full rounded-md border bg-background px-3"><option value="active">启用</option><option value="disabled">停用</option></select></label><label className="flex gap-2 text-sm"><input type="checkbox" name="confirmAccess" value="confirm" required />我确认角色或状态变更会立即使目标账户旧会话失效。</label><Button type="submit" disabled={isSelf}>保存角色与状态</Button></form></CardContent></Card>
        </section>

        <Card><CardHeader><CardTitle>登录与验证</CardTitle></CardHeader><CardContent><dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{row("密码登录", user.passwordHash ? "可用" : "不可用")}{row("第三方 Provider", user.accounts.map((item) => item.provider).join("、") || "无")}{row("邮箱验证时间", user.emailVerifiedAt ? formatAdminDate(user.emailVerifiedAt, timeZone) : "未验证")}{row("密码修改时间", user.passwordChangedAt ? formatAdminDate(user.passwordChangedAt, timeZone) : "暂无记录")}{row("最近成功登录", lastSuccess ? `${formatAdminDate(lastSuccess.createdAt, timeZone)} · ${lastSuccess.ipAddress}` : "暂无")}{row("最近失败登录", lastFailure ? `${formatAdminDate(lastFailure.createdAt, timeZone)} · ${lastFailure.ipAddress}` : "暂无")}{row("当前锁定", locks.length ? `${locks.length} 条有效锁定` : "未锁定")}{row("会话版本", user.authVersion)}</dl></CardContent></Card>

        <Card><CardHeader><CardTitle>关联业务资料</CardTitle></CardHeader><CardContent className="space-y-4"><div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">{[["订单", orders], ["优惠码使用", redemptions], ["评价", reviews], ["联系记录", contacts], ["保存地址", addresses]].map(([label, value]) => <div key={String(label)} className="rounded-md border p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-xl font-semibold">{value}</p></div>)}</div>{user.role === "customer" ? <Button asChild variant="outline"><Link href={`/admin/customers/${encodeURIComponent(user.email)}`}>打开完整客户资料</Link></Button> : <p className="text-sm text-muted-foreground">该账户尚无订单或询盘客户资料</p>}</CardContent></Card>

        <Card><CardHeader><CardTitle>安全操作</CardTitle></CardHeader><CardContent className="grid gap-5 lg:grid-cols-3">
          <form action={resetUserPassword} className="space-y-3 rounded-md border p-4"><h3 className="font-medium">重置密码</h3><input type="hidden" name="id" value={id} /><input name="administratorPassword" type="password" required placeholder="当前管理员密码" className="h-10 w-full rounded-md border bg-background px-3" /><input name="password" type="password" required minLength={passwordPolicy.minLength} maxLength={passwordPolicy.maxLength} placeholder="目标账户新密码" className="h-10 w-full rounded-md border bg-background px-3" /><input name="confirmPassword" type="password" required minLength={passwordPolicy.minLength} maxLength={passwordPolicy.maxLength} placeholder="确认新密码" className="h-10 w-full rounded-md border bg-background px-3" /><Button type="submit" disabled={isSelf}>重置密码</Button>{isSelf ? <p className="text-xs text-muted-foreground">请使用安全中心的“我的密码”。</p> : null}</form>
          <form action={forceSignOutUser} className="space-y-3 rounded-md border p-4"><h3 className="font-medium">退出所有设备</h3><p className="text-sm text-muted-foreground">递增会话版本，不修改密码。</p><input type="hidden" name="id" value={id} /><label className="flex gap-2 text-sm"><input type="checkbox" required />我确认使全部旧会话失效</label><Button type="submit" variant="outline">退出所有设备</Button></form>
          <form action={unlockUserLoginLocks} className="space-y-3 rounded-md border p-4"><h3 className="font-medium">解除账户锁定</h3><p className="text-sm text-muted-foreground">当前有效锁定：{locks.length} 条</p><input type="hidden" name="id" value={id} /><Button type="submit" variant="outline" disabled={!locks.length}>解除登录锁定</Button></form>
        </CardContent></Card>

        <Card className="border-destructive/40"><CardHeader><CardTitle className="text-destructive">危险操作</CardTitle></CardHeader><CardContent className="space-y-5"><div className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">日常管理请通过“角色与状态”停用账户。永久删除仅适用于没有任何订单、优惠码、评价、工单或地址历史的账户。</div><form action={permanentlyDeleteUser} className="max-w-xl space-y-3"><input type="hidden" name="id" value={id} /><input name="administratorPassword" type="password" required placeholder="当前管理员密码" className="h-10 w-full rounded-md border bg-background px-3" /><label className="block text-sm">输入 <code>DELETE {user.email}</code><input name="confirmation" required className="mt-1 h-10 w-full rounded-md border bg-background px-3" /></label><Button type="submit" variant="destructive" disabled={isSelf}>永久删除账户</Button></form></CardContent></Card>
      </div>
    </AdminShell>
  );
}
