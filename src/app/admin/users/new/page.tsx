import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { Button } from "@/components/ui/button";
import { createAdminUser } from "@/lib/admin/user-actions";

const errorMessages: Record<string, string> = {
  invalid_fields: "請確認 Email、角色與狀態是否正確。",
  password_too_short: "密碼至少需要 8 位。",
  password_mismatch: "兩次輸入的密碼不一致。",
  email_exists: "該 Email 已經存在。"
};

export default async function NewAdminUserPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <AdminShell
      title="新增用戶"
      description="建立普通用戶或管理員帳戶。新密碼會安全 hash 後保存。"
      callbackUrl="/admin/users/new"
    >
      <div className="space-y-5">
        <Button asChild variant="outline">
          <Link href="/admin/users">返回用戶列表</Link>
        </Button>

        {error ? (
          <p className="rounded-md border bg-muted p-3 text-sm text-muted-foreground">
            {errorMessages[error] ?? "新增失敗，請稍後再試。"}
          </p>
        ) : null}

        <form action={createAdminUser} className="max-w-2xl space-y-5 rounded-md border bg-card p-5">
          <label className="block space-y-2 text-sm">
            <span className="font-medium">用戶名</span>
            <input
              name="name"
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
              className="h-10 w-full rounded-md border bg-background px-3"
            />
          </label>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="block space-y-2 text-sm">
              <span className="font-medium">密碼 *</span>
              <input
                name="password"
                type="password"
                required
                minLength={8}
                className="h-10 w-full rounded-md border bg-background px-3"
              />
            </label>

            <label className="block space-y-2 text-sm">
              <span className="font-medium">確認密碼 *</span>
              <input
                name="confirmPassword"
                type="password"
                required
                minLength={8}
                className="h-10 w-full rounded-md border bg-background px-3"
              />
            </label>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="block space-y-2 text-sm">
              <span className="font-medium">角色 *</span>
              <select
                name="role"
                required
                defaultValue="customer"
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
                defaultValue="active"
                className="h-10 w-full rounded-md border bg-background px-3"
              >
                <option value="active">啟用</option>
                <option value="disabled">停用</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="submit">新增用戶</Button>
            <Button asChild variant="outline">
              <Link href="/admin/users">取消</Link>
            </Button>
          </div>
        </form>
      </div>
    </AdminShell>
  );
}
