import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { Button } from "@/components/ui/button";
import { createAdminUser } from "@/lib/admin/user-actions";

const errorMessages: Record<string, string> = {
  invalid_fields: "请确认 Email、角色与状态是否正确。",
  password_too_short: "密码至少需要 12 个字符。",
  password_too_long: "密码不能超过 128 个字符。",
  password_blank: "密码不能只包含空格。",
  password_weak: "该密码过于常见，请使用更安全的密码。",
  password_mismatch: "两次输入的密码不一致。",
  email_exists: "该 Email 已经存在。"
};

export default async function NewAdminUserPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <AdminShell
      title="新增账户"
      description="建立客户或超级管理员账户。密码将按统一安全策略校验并安全保存。"
      callbackUrl="/admin/users/new"
    >
      <div className="space-y-5">
        <Button asChild variant="outline">
          <Link href="/admin/users">返回账户与权限</Link>
        </Button>

        {error ? (
          <p className="rounded-md border bg-muted p-3 text-sm text-muted-foreground">
            {errorMessages[error] ?? "新增失败，请稍后再试。"}
          </p>
        ) : null}

        <form action={createAdminUser} className="max-w-2xl space-y-5 rounded-md border bg-card p-5">
          <label className="block space-y-2 text-sm">
            <span className="font-medium">姓名</span>
            <input
              name="name"
              className="h-10 w-full rounded-md border bg-background px-3"
              placeholder="选填"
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
              <span className="font-medium">密码 *</span>
              <input
                name="password"
                type="password"
                required
                minLength={12}
                maxLength={128}
                className="h-10 w-full rounded-md border bg-background px-3"
              />
            </label>

            <label className="block space-y-2 text-sm">
              <span className="font-medium">确认密码 *</span>
              <input
                name="confirmPassword"
                type="password"
                required
                minLength={12}
                maxLength={128}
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
                <option value="customer">客户</option>
                <option value="super_admin">超级管理员</option>
              </select>
            </label>

            <label className="block space-y-2 text-sm">
              <span className="font-medium">状态 *</span>
              <select
                name="status"
                required
                defaultValue="active"
                className="h-10 w-full rounded-md border bg-background px-3"
              >
                <option value="active">启用</option>
                <option value="disabled">停用</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="submit">新增账户</Button>
            <Button asChild variant="outline">
              <Link href="/admin/users">取消</Link>
            </Button>
          </div>
        </form>
      </div>
    </AdminShell>
  );
}
