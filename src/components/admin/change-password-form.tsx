"use client";

import { useState, useTransition } from "react";
import { signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { changeCurrentPassword, type ChangePasswordResult } from "@/lib/auth/change-password";

const errorMessages: Record<NonNullable<ChangePasswordResult["error"]>, string> = {
  unauthorized: "您没有权限执行此操作。",
  invalid_current_password: "当前密码不正确。",
  password_mismatch: "两次输入的新密码不一致。",
  password_required: "新密码不能为空。",
  password_unchanged: "新密码不能和当前密码相同。",
  password_too_short: "密码至少需要 12 个字符。",
  password_too_long: "密码不能超过 128 个字符。",
  password_blank: "密码不能只包含空格。",
  password_weak: "该密码过于常见，请使用更安全的密码。"
};

export function ChangePasswordForm() {
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const [newPassword, setNewPassword] = useState("");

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

          await signOut({ callbackUrl: "/login?message=password_changed" });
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
          minLength={12}
          maxLength={128}
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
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
          minLength={12}
          maxLength={128}
          className="h-10 w-full rounded-md border bg-background px-3"
        />
      </label>
      <div className="rounded-md border bg-muted p-3 text-sm text-muted-foreground" aria-live="polite">
        <p className={newPassword.length >= 12 ? "text-green-700" : ""}>至少 12 个字符</p>
        <p className={newPassword.length <= 128 ? "mt-1 text-green-700" : "mt-1 text-destructive"}>不超过 128 个字符</p>
        <p className={newPassword.trim() ? "mt-1 text-green-700" : "mt-1"}>不能只包含空格或使用常见弱密码</p>
        <p className="mt-1">建议混合字母、数字和符号，但不强制作复杂度组合。</p>
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <Button type="submit" disabled={pending}>
        {pending ? "修改中..." : "修改密码"}
      </Button>
    </form>
  );
}
