"use client";

import { useState, useTransition } from "react";
import { signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { changeCurrentPassword, type ChangePasswordResult } from "@/lib/auth/change-password";

const errorMessages: Record<NonNullable<ChangePasswordResult["error"]>, string> = {
  unauthorized: "您沒有權限執行此操作。",
  invalid_current_password: "目前密碼不正確。",
  password_mismatch: "兩次輸入的新密碼不一致。",
  password_required: "新密碼不能為空。",
  password_unchanged: "新密碼不能和目前密碼相同。"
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

          await signOut({ callbackUrl: "/login?message=password_changed" });
        });
      }}
    >
      <label className="block space-y-2 text-sm">
        <span className="font-medium">目前密碼</span>
        <input
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          required
          className="h-10 w-full rounded-md border bg-background px-3"
        />
      </label>
      <label className="block space-y-2 text-sm">
        <span className="font-medium">新密碼</span>
        <input
          name="newPassword"
          type="password"
          autoComplete="new-password"
          required
          className="h-10 w-full rounded-md border bg-background px-3"
        />
      </label>
      <label className="block space-y-2 text-sm">
        <span className="font-medium">確認新密碼</span>
        <input
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          className="h-10 w-full rounded-md border bg-background px-3"
        />
      </label>
      <div className="rounded-md border bg-muted p-3 text-sm text-muted-foreground">
        <p>建議使用包含大小寫字母、數字和特殊符號的複雜密碼。</p>
        <p className="mt-1">請不要使用常見密碼或與其他網站相同的密碼。</p>
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <Button type="submit" disabled={pending}>
        修改密碼
      </Button>
    </form>
  );
}
