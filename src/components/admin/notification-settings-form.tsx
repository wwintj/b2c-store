"use client";

import { useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import {
  sendTelegramTestNotification,
  updateNotificationSettings
} from "@/lib/settings/notification-settings-actions";
import type { NotificationSettings } from "@/lib/settings/notification-settings";

function ToggleField({
  name,
  title,
  description,
  defaultChecked
}: {
  name: string;
  title: string;
  description?: string;
  defaultChecked: boolean;
}) {
  return (
    <label className="flex items-start gap-3 rounded-md border bg-muted/30 p-4 text-sm">
      <input
        type="checkbox"
        name={name}
        value="true"
        defaultChecked={defaultChecked}
        className="mt-1 h-4 w-4"
      />
      <span className="space-y-1">
        <span className="block font-medium">{title}</span>
        {description ? <span className="block text-muted-foreground">{description}</span> : null}
      </span>
    </label>
  );
}

export function NotificationSettingsForm({
  settings,
  maskedToken
}: {
  settings: NotificationSettings;
  maskedToken: string;
}) {
  const [status, setStatus] = useState<"idle" | "saved" | "error" | "test-sent" | "test-error">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const [testing, startTesting] = useTransition();
  const toastMessage =
    status === "saved"
      ? "通知設定已保存。"
      : status === "error"
        ? errorMessage || "保存失敗，請稍後再試。"
        : status === "test-sent"
          ? "測試通知發送成功。"
          : status === "test-error"
            ? errorMessage || "測試通知發送失敗，請檢查 Bot Token 和 Chat ID。"
            : "";

  return (
    <div className="space-y-6">
      <AdminToast
        type={status === "error" || status === "test-error" ? "error" : "success"}
        message={toastMessage}
      />

      <form
        className="space-y-6"
        onSubmit={(event) => {
          event.preventDefault();
          setStatus("idle");
          setErrorMessage("");
          const formData = new FormData(event.currentTarget);

          startTransition(async () => {
            try {
              const result = await updateNotificationSettings(formData);
              if (!result.ok) {
                setErrorMessage(
                  result.error === "invalid_token"
                    ? "Telegram Bot Token 格式不正確。"
                    : result.error === "invalid_chat_id"
                      ? "Telegram Chat ID 格式不正確。"
                      : "保存失敗，請稍後再試。"
                );
              }
              setStatus(result.ok ? "saved" : "error");
            } catch {
              setStatus("error");
            }
          });
        }}
      >
        <section className="space-y-4 rounded-md border bg-card p-4">
          <div>
            <h2 className="text-lg font-semibold">Telegram 通知配置</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Bot Token 只在服務端保存和使用。頁面只顯示脫敏後的 Token。
            </p>
          </div>

          <ToggleField
            name="telegramEnabled"
            title="啟用 Telegram 通知"
            description="開啟後，已啟用的事件會嘗試發送 Telegram 通知。"
            defaultChecked={settings.telegramEnabled}
          />

          <label className="block space-y-2 text-sm">
            <span className="font-medium">Telegram Bot Token</span>
            {maskedToken ? (
              <span className="block rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
                目前保存：{maskedToken}
              </span>
            ) : null}
            <input
              name="telegramBotToken"
              type="password"
              autoComplete="off"
              placeholder={maskedToken ? "留空則保留目前 Token" : "例如 123456:ABC..."}
              className="h-10 w-full rounded-md border bg-background px-3"
            />
            <span className="block text-xs text-muted-foreground">
              保存時會自動去除前後空格；留空則保留已保存 Token。
            </span>
          </label>

          <label className="flex items-start gap-3 rounded-md border bg-muted/30 p-4 text-sm">
            <input type="checkbox" name="clearTelegramBotToken" value="true" className="mt-1 h-4 w-4" />
            <span>
              <span className="block font-medium">清除目前 Telegram Bot Token</span>
              <span className="block text-muted-foreground">勾選後保存會移除已保存的 Token。</span>
            </span>
          </label>

          <label className="block space-y-2 text-sm">
            <span className="font-medium">Telegram Chat ID</span>
            <input
              name="telegramChatId"
              defaultValue={settings.telegramChatId}
              placeholder="支持個人、群組或頻道 Chat ID，例如 -100xxxxxxxxxx"
              className="h-10 w-full rounded-md border bg-background px-3"
            />
          </label>
        </section>

        <section className="space-y-4 rounded-md border bg-card p-4">
          <div>
            <h2 className="text-lg font-semibold">通知事件開關</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              關閉某個事件後，郵件和 Telegram 都不會為該事件發送管理員通知。
            </p>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <ToggleField name="notifyNewOrder" title="新訂單通知" defaultChecked={settings.notifyNewOrder} />
            <ToggleField
              name="notifyNewContactMessage"
              title="新留言通知"
              defaultChecked={settings.notifyNewContactMessage}
            />
            <ToggleField
              name="notifyNewUserRegistration"
              title="新用戶註冊通知"
              defaultChecked={settings.notifyNewUserRegistration}
            />
            <ToggleField
              name="notifyOrderStatusChanged"
              title="訂單狀態變化通知"
              defaultChecked={settings.notifyOrderStatusChanged}
            />
            <ToggleField
              name="notifyPaymentStatusChanged"
              title="支付狀態變化通知"
              defaultChecked={settings.notifyPaymentStatusChanged}
            />
          </div>
        </section>

        <Button type="submit" disabled={pending}>
          {pending ? "保存中..." : "保存通知設定"}
        </Button>
      </form>

      <form
        className="space-y-4 rounded-md border bg-card p-4"
        onSubmit={(event) => {
          event.preventDefault();
          setStatus("idle");
          setErrorMessage("");
          const formData = new FormData(event.currentTarget);

          startTesting(async () => {
            try {
              const result = await sendTelegramTestNotification(formData);
              if (!result.ok) {
                setErrorMessage(result.error || "測試通知發送失敗，請檢查 Bot Token 和 Chat ID。");
              }
              setStatus(result.ok ? "test-sent" : "test-error");
            } catch {
              setStatus("test-error");
            }
          });
        }}
      >
        <div>
          <h2 className="text-lg font-semibold">Telegram 測試通知</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            請先保存 Bot Token 和 Chat ID，再發送測試通知。
          </p>
        </div>
        <label className="block space-y-2 text-sm">
          <span className="font-medium">測試消息內容</span>
          <textarea
            name="testMessage"
            defaultValue="desinged by T"
            className="min-h-24 w-full rounded-md border bg-background px-3 py-2"
          />
        </label>
        <Button type="submit" variant="outline" disabled={testing}>
          {testing ? "發送中..." : "發送測試通知"}
        </Button>
      </form>
    </div>
  );
}
