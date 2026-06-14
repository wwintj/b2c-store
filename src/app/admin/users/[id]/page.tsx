import Link from "next/link";
import { notFound } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import { AdminShell } from "@/components/admin-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  params
}: {
  params: Promise<{ id: string }>;
}) {
  noStore();

  const { id } = await params;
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
      }
    }
  });

  if (!user) {
    notFound();
  }

  return (
    <AdminShell
      title="用戶詳情"
      description="查看用戶基本資料與關聯登入方式。敏感密碼與 token 不會顯示。"
      callbackUrl={`/admin/users/${id}`}
    >
      <div className="space-y-5">
        <Button asChild variant="outline">
          <Link href="/admin/users">返回用戶列表</Link>
        </Button>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(280px,0.8fr)]">
          <Card>
            <CardHeader>
              <CardTitle>基本資料</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p>
                <span className="font-medium">用戶 ID：</span>
                <span className="text-muted-foreground">{user.id}</span>
              </p>
              <p>
                <span className="font-medium">名稱：</span>
                <span className="text-muted-foreground">{user.name || "-"}</span>
              </p>
              <p>
                <span className="font-medium">Email：</span>
                <span className="text-muted-foreground">{user.email}</span>
              </p>
              <p>
                <span className="font-medium">角色：</span>
                <span className="text-muted-foreground">{roleLabel(user.role)}</span>
              </p>
              <p>
                <span className="font-medium">狀態：</span>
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
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>時間資訊</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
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
      </div>
    </AdminShell>
  );
}
