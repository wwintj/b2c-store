import Link from "next/link";
import { notFound } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { DeleteUserButton } from "@/components/admin/delete-user-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { updateAdminUser } from "@/lib/admin/user-actions";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("zh-TW", {
    dateStyle: "medium",
    timeStyle: "medium",
    timeZone: "UTC"
  }).format(date);
}

function roleLabel(role: string) {
  return role === "super_admin" ? "管理員" : "普通用戶";
}

function statusLabel(status: string) {
  return status === "active" ? "啟用" : "停用";
}

export default async function AdminUserDetailPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  noStore();

  const [session, { id }, { error, saved }] = await Promise.all([
    requireSuperAdmin("/admin/users"),
    params,
    searchParams
  ]);
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      email: true,
      emailVerifiedAt: true,
      name: true,
      image: true,
      role: true,
      status: true,
      locale: true,
      createdAt: true,
      updatedAt: true,
      accounts: {
        select: {
          id: true,
          provider: true,
          type: true
        }
      },
      addresses: {
        orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
        select: {
          id: true,
          label: true,
          name: true,
          phone: true,
          country: true,
          state: true,
          city: true,
          addressLine1: true,
          addressLine2: true,
          postalCode: true,
          isDefault: true
        }
      }
    }
  });

  if (!user) {
    notFound();
  }

  const errorMessages: Record<string, string> = {
    invalid_fields: "請確認 Email、角色與狀態是否正確。",
    password_too_short: "新密碼至少需要 8 位。",
    password_mismatch: "兩次輸入的新密碼不一致。",
    email_exists: "該 Email 已經存在。",
    cannot_delete_self: "不能刪除目前登入的自己。",
    cannot_downgrade_self: "不能停用或降級目前登入的自己。",
    last_super_admin: "不能刪除、停用或降級最後一個啟用中的管理員。",
    not_found: "用戶不存在。"
  };
  const isSelf = user.id === session.user.id;

  return (
    <AdminShell
      title="用戶詳情"
      description="查看用戶基本資料與關聯登入方式。敏感密碼與 token 不會顯示。"
      callbackUrl={`/admin/users/${id}`}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap justify-between gap-3">
          <Button asChild variant="outline">
            <Link href="/admin/users">返回用戶列表</Link>
          </Button>
          <DeleteUserButton id={user.id} disabled={isSelf} />
        </div>

        {saved ? (
          <p className="rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-700">
            用戶資料已保存。
          </p>
        ) : null}
        {error ? (
          <p className="rounded-md border bg-muted p-3 text-sm text-muted-foreground">
            {errorMessages[error] ?? "操作失敗，請稍後再試。"}
          </p>
        ) : null}

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(280px,0.8fr)]">
          <Card>
            <CardHeader>
              <CardTitle>編輯用戶</CardTitle>
            </CardHeader>
            <CardContent>
              <form action={updateAdminUser} className="space-y-5">
                <input type="hidden" name="id" value={user.id} />

                <div className="rounded-md bg-muted/50 p-3 text-xs text-muted-foreground">
                  用戶 ID：{user.id}
                </div>

                <label className="block space-y-2 text-sm">
                  <span className="font-medium">用戶名</span>
                  <input
                    name="name"
                    defaultValue={user.name || ""}
                    className="h-10 w-full rounded-md border bg-background px-3"
                    placeholder="選填"
                  />
                </label>

                <label className="block space-y-2 text-sm">
                  <span className="font-medium">Email *</span>
                  <input
                    name="email"
                    type="email"
                    required
                    defaultValue={user.email}
                    className="h-10 w-full rounded-md border bg-background px-3"
                  />
                </label>

                <div className="grid gap-4 md:grid-cols-2">
                  <label className="block space-y-2 text-sm">
                    <span className="font-medium">角色 *</span>
                    <select
                      name="role"
                      required
                      defaultValue={user.role}
                      className="h-10 w-full rounded-md border bg-background px-3"
                    >
                      <option value="customer">普通用戶</option>
                      <option value="super_admin">管理員</option>
                    </select>
                  </label>

                  <label className="block space-y-2 text-sm">
                    <span className="font-medium">狀態 *</span>
                    <select
                      name="status"
                      required
                      defaultValue={user.status}
                      className="h-10 w-full rounded-md border bg-background px-3"
                    >
                      <option value="active">啟用</option>
                      <option value="disabled">停用</option>
                    </select>
                  </label>
                </div>

                <div className="rounded-md border p-4">
                  <h3 className="font-medium">重置密碼</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    留空則不修改密碼；填寫後會重新 hash 保存。
                  </p>
                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <label className="block space-y-2 text-sm">
                      <span className="font-medium">新密碼</span>
                      <input
                        name="password"
                        type="password"
                        minLength={8}
                        className="h-10 w-full rounded-md border bg-background px-3"
                      />
                    </label>

                    <label className="block space-y-2 text-sm">
                      <span className="font-medium">確認新密碼</span>
                      <input
                        name="confirmPassword"
                        type="password"
                        minLength={8}
                        className="h-10 w-full rounded-md border bg-background px-3"
                      />
                    </label>
                  </div>
                </div>

                <Button type="submit">保存用戶</Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>帳戶資訊</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p>
                <span className="font-medium">目前角色：</span>
                <span className="text-muted-foreground">{roleLabel(user.role)}</span>
              </p>
              <p>
                <span className="font-medium">目前狀態：</span>
                <span className="text-muted-foreground">{statusLabel(user.status)}</span>
              </p>
              <p>
                <span className="font-medium">偏好語言：</span>
                <span className="text-muted-foreground">{user.locale || "-"}</span>
              </p>
              <p>
                <span className="font-medium">Email 驗證：</span>
                <span className="text-muted-foreground">
                  {user.emailVerifiedAt ? formatDate(user.emailVerifiedAt) : "未驗證"}
                </span>
              </p>
              {user.image ? (
                <p>
                  <span className="font-medium">頭像 URL：</span>
                  <span className="break-all text-muted-foreground">{user.image}</span>
                </p>
              ) : null}
              <p>
                <span className="font-medium">註冊時間：</span>
                <span className="text-muted-foreground">{formatDate(user.createdAt)}</span>
              </p>
              <p>
                <span className="font-medium">更新時間：</span>
                <span className="text-muted-foreground">{formatDate(user.updatedAt)}</span>
              </p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>相關帳戶資訊</CardTitle>
          </CardHeader>
          <CardContent>
            {user.accounts.length ? (
              <div className="overflow-x-auto rounded-md border">
                <table className="min-w-[560px] w-full text-left text-sm">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="px-3 py-2 font-medium">Provider</th>
                      <th className="px-3 py-2 font-medium">類型</th>
                      <th className="px-3 py-2 font-medium">帳戶記錄 ID</th>
                    </tr>
                  </thead>
                  <tbody>
                    {user.accounts.map((account) => (
                      <tr key={account.id} className="border-t">
                        <td className="px-3 py-3">{account.provider}</td>
                        <td className="px-3 py-3">{account.type}</td>
                        <td className="px-3 py-3">{account.id}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">暫無第三方登入帳戶。</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>用戶地址</CardTitle>
          </CardHeader>
          <CardContent>
            {user.addresses.length ? (
              <div className="overflow-x-auto rounded-md border">
                <table className="min-w-[920px] w-full text-left text-sm">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="px-3 py-2 font-medium">標籤</th>
                      <th className="px-3 py-2 font-medium">姓名</th>
                      <th className="px-3 py-2 font-medium">電話</th>
                      <th className="px-3 py-2 font-medium">國家 / 地區</th>
                      <th className="px-3 py-2 font-medium">城市</th>
                      <th className="px-3 py-2 font-medium">詳細地址</th>
                      <th className="px-3 py-2 font-medium">郵編</th>
                      <th className="px-3 py-2 font-medium">默認</th>
                    </tr>
                  </thead>
                  <tbody>
                    {user.addresses.map((address) => (
                      <tr key={address.id} className="border-t">
                        <td className="px-3 py-3">{address.label || "-"}</td>
                        <td className="px-3 py-3">{address.name}</td>
                        <td className="px-3 py-3">{address.phone}</td>
                        <td className="px-3 py-3">
                          {address.country}{address.state ? ` / ${address.state}` : ""}
                        </td>
                        <td className="px-3 py-3">{address.city}</td>
                        <td className="px-3 py-3">
                          {address.addressLine1}
                          {address.addressLine2 ? `, ${address.addressLine2}` : ""}
                        </td>
                        <td className="px-3 py-3">{address.postalCode}</td>
                        <td className="px-3 py-3">{address.isDefault ? "是" : "否"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">暫無保存地址。</p>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminShell>
  );
}
