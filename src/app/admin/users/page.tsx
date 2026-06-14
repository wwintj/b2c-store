import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import { AdminShell } from "@/components/admin-shell";
import { DeleteUserButton } from "@/components/admin/delete-user-button";
import { Button } from "@/components/ui/button";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("zh-TW", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC"
  }).format(date);
}

function roleLabel(role: string) {
  return role === "super_admin" ? "管理員" : "普通用戶";
}

function statusLabel(status: string) {
  return status === "active" ? "啟用" : "停用";
}

function buildUsersHref(params: { q?: string; role?: string }) {
  const query = new URLSearchParams();

  if (params.q) query.set("q", params.q);
  if (params.role && params.role !== "all") query.set("role", params.role);

  const value = query.toString();
  return `/admin/users${value ? `?${value}` : ""}`;
}

export default async function AdminUsersPage({
  searchParams
}: {
  searchParams: Promise<{ q?: string; role?: string; error?: string; deleted?: string }>;
}) {
  noStore();

  const session = await requireSuperAdmin("/admin/users");
  const { q = "", role = "all", error, deleted } = await searchParams;
  const keyword = q.trim();
  const where: Prisma.UserWhereInput = {};

  if (keyword) {
    where.OR = [
      { email: { contains: keyword } },
      { name: { contains: keyword } }
    ];
  }

  if (role === "admin") {
    where.role = "super_admin";
  } else if (role === "customer") {
    where.role = "customer";
  }

  const users = await prisma.user.findMany({
    where,
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      status: true,
      createdAt: true,
      updatedAt: true
    },
    orderBy: {
      createdAt: "desc"
    },
    take: 200
  });

  return (
    <AdminShell
      title="用戶管理"
      description="查看、建立、編輯與刪除系統用戶。敏感密碼與 token 不會顯示。"
      callbackUrl="/admin/users"
    >
      <div className="space-y-5">
        <div className="flex justify-end">
          <Button asChild>
            <Link href="/admin/users/new">新增用戶</Link>
          </Button>
        </div>

        {deleted ? (
          <p className="rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-700">
            用戶已刪除。
          </p>
        ) : null}
        {error ? (
          <p className="rounded-md border bg-muted p-3 text-sm text-muted-foreground">
            操作失敗：{error}
          </p>
        ) : null}

        <form
          action="/admin/users"
          className="grid gap-3 rounded-md border bg-card p-4 md:grid-cols-[minmax(220px,1fr)_180px_auto] md:items-end"
        >
          <label className="space-y-2 text-sm">
            <span className="font-medium">搜尋</span>
            <input
              name="q"
              defaultValue={keyword}
              placeholder="按名稱或 Email 搜尋"
              className="h-10 w-full rounded-md border bg-background px-3"
            />
          </label>

          <label className="space-y-2 text-sm">
            <span className="font-medium">角色</span>
            <select
              name="role"
              defaultValue={role}
              className="h-10 w-full rounded-md border bg-background px-3"
            >
              <option value="all">全部</option>
              <option value="admin">管理員</option>
              <option value="customer">普通用戶</option>
            </select>
          </label>

          <div className="flex gap-2">
            <Button type="submit">篩選</Button>
            <Button asChild variant="outline">
              <Link href="/admin/users">清除</Link>
            </Button>
          </div>
        </form>

        <div className="flex flex-wrap gap-2 text-sm">
          {[
            { value: "all", label: "全部" },
            { value: "admin", label: "管理員" },
            { value: "customer", label: "普通用戶" }
          ].map((item) => (
            <Button
              key={item.value}
              asChild
              size="sm"
              variant={role === item.value ? "default" : "outline"}
            >
              <Link href={buildUsersHref({ q: keyword, role: item.value })}>
                {item.label}
              </Link>
            </Button>
          ))}
        </div>

        <div className="overflow-x-auto rounded-md border">
          <table className="min-w-[920px] w-full text-left text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="px-3 py-2 font-medium">名稱</th>
                <th className="px-3 py-2 font-medium">Email</th>
                <th className="px-3 py-2 font-medium">角色</th>
                <th className="px-3 py-2 font-medium">狀態</th>
                <th className="px-3 py-2 font-medium">註冊時間</th>
                <th className="px-3 py-2 font-medium">更新時間</th>
                <th className="px-3 py-2 font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {users.length ? (
                users.map((user) => (
                  <tr key={user.id} className="border-t">
                    <td className="px-3 py-3">{user.name || "-"}</td>
                    <td className="px-3 py-3">{user.email}</td>
                    <td className="px-3 py-3">{roleLabel(user.role)}</td>
                    <td className="px-3 py-3">{statusLabel(user.status)}</td>
                    <td className="px-3 py-3">{formatDate(user.createdAt)}</td>
                    <td className="px-3 py-3">{formatDate(user.updatedAt)}</td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-2">
                      <Button asChild variant="outline" size="sm">
                        <Link href={`/admin/users/${user.id}`}>查看 / 編輯</Link>
                      </Button>
                      <DeleteUserButton
                        id={user.id}
                        disabled={user.id === session.user.id}
                      />
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="px-3 py-8 text-center text-muted-foreground">
                    暫無符合條件的用戶
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
}
