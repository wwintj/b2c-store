"use client";

import { useState, useTransition } from "react";
import { signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { changeCurrentPassword, type ChangePasswordResult } from "@/lib/auth/change-password";

const errorMessages: Record<NonNullable<ChangePasswordResult["error"]>, string> = {
  unauthorized: "你没有权限执行此操作。",
  invalid_current_password: "当前密码不正确。",
  password_mismatch: "两次输入的新密码不一致。",
  password_required: "新密码不能为空。",
  password_unchanged: "新密码不能和当前密码相同。"
};

export function ChangePasswordForm() {
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="max-w-md space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        setError("");

        const formData = new FormData(event.currentTarget);

        startTransition(async () => {
          const result = await changeCurrentPassword(formData);

          if (!result.ok) {
            setError(errorMessages[result.error ?? "unauthorized"]);
            return;
          }

          await signOut({ callbackUrl: "/zh/login?message=password_changed" });
        });
      }}
    >
      <label className="block space-y-2 text-sm">
        <span className="font-medium">当前密码</span>
        <input
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          required
          className="h-10 w-full rounded-md border bg-background px-3"
        />
      </label>
      <label className="block space-y-2 text-sm">
        <span className="font-medium">新密码</span>
        <input
          name="newPassword"
          type="password"
          autoComplete="new-password"
          required
          className="h-10 w-full rounded-md border bg-background px-3"
        />
      </label>
      <label className="block space-y-2 text-sm">
        <span className="font-medium">确认新密码</span>
        <input
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          className="h-10 w-full rounded-md border bg-background px-3"
        />
      </label>
      <div className="rounded-md border bg-muted p-3 text-sm text-muted-foreground">
        <p>建议使用包含大小写字母、数字和特殊符号的复杂密码。</p>
        <p className="mt-1">请不要使用常见密码或与其他网站相同的密码。</p>
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <Button type="submit" disabled={pending}>
        修改密码
      </Button>
    </form>
  );
}
