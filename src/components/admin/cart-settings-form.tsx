"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { updateCartSettings } from "@/lib/settings/cart-settings-actions";

export function CartSettingsForm({ enabled }: { enabled: boolean }) {
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        setStatus("idle");

        const formData = new FormData(event.currentTarget);
        startTransition(async () => {
          try {
            const result = await updateCartSettings(formData);
            setStatus(result.ok ? "saved" : "error");
          } catch {
            setStatus("error");
          }
        });
      }}
    >
      <section className="space-y-4 rounded-md border bg-card p-4">
        <div>
          <h2 className="text-lg font-semibold">前台購物車與會員總開關</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            開啟後：前台顯示價格、會員入口、購物車入口與購買相關按鈕。
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            關閉後：前台隱藏價格、會員入口、購物車入口與購買相關按鈕。
          </p>
        </div>

        <label className="flex items-start gap-3 rounded-md border bg-muted/30 p-4 text-sm">
          <input
            type="checkbox"
            name="enabled"
            value="true"
            defaultChecked={enabled}
            className="mt-1 h-4 w-4"
          />
          <span className="space-y-1">
            <span className="block font-medium">啟用購物車與會員功能</span>
            <span className="block text-muted-foreground">
              僅控制前台顯示，不影響後台商品價格欄位的錄入與編輯。
            </span>
          </span>
        </label>
      </section>

      {status === "saved" ? (
        <p className="text-sm text-muted-foreground">購物車設定已儲存。</p>
      ) : null}
      {status === "error" ? (
        <p className="text-sm text-destructive">儲存失敗，請稍後再試。</p>
      ) : null}

      <Button type="submit" disabled={pending}>
        儲存設定
      </Button>
    </form>
  );
}
