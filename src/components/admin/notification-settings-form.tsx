"use client";

import { useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import {
  sendTestEmailNotification,
  sendTelegramTestNotification,
  updateNotificationSettings
} from "@/lib/settings/notification-settings-actions";
import type { PublicNotificationSettings } from "@/lib/settings/notification-settings";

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
  settings: PublicNotificationSettings;
  maskedToken: string;
}) {
  const [status, setStatus] = useState<
    "idle" | "saved" | "error" | "telegram-sent" | "telegram-error" | "email-sent" | "email-error"
  >("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const [testingTelegram, startTestingTelegram] = useTransition();
  const [testingEmail, startTestingEmail] = useTransition();
  const toastMessage =
    status === "saved"
      ? "通知設定已保存。"
      : status === "error"
        ? errorMessage || "保存失敗，請稍後再試。"
        : status === "telegram-sent"
          ? "測試通知發送成功。"
          : status === "telegram-error"
            ? errorMessage || "測試通知發送失敗，請檢查 Bot Token 和 Chat ID。"
            : status === "email-sent"
              ? "測試郵件發送成功。"
              : status === "email-error"
                ? errorMessage || "測試郵件發送失敗，請檢查 SMTP 配置。"
                : "";

  return (
    <div className="space-y-6">
      <AdminToast
        type={status === "error" || status === "telegram-error" || status === "email-error" ? "error" : "success"}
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
                      : result.error === "invalid_admin_email"
                        ? "管理員通知郵箱格式不正確。"
                        : result.error === "invalid_from_email"
                          ? "發件人郵箱格式不正確。"
                          : result.error === "invalid_gmail_sender"
                            ? "Gmail 發件郵箱格式不正確。"
                            : result.error === "missing_crypto_secret"
                              ? "服務器缺少加密密鑰，無法保存 SMTP/Gmail 敏感配置。請先配置 AUTH_SECRET 或 NEXTAUTH_SECRET。"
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
            <h2 className="text-lg font-semibold">郵件通知配置</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              郵件通知和 Telegram 通知相互獨立。敏感配置會加密保存，頁面不會顯示已保存的密碼或 Token 明文。
            </p>
          </div>

          <ToggleField
            name="emailEnabled"
            title="啟用郵件通知"
            description="開啟後，已啟用的郵件事件會嘗試發送郵件通知。"
            defaultChecked={settings.emailEnabled}
          />

          <label className="block space-y-2 text-sm">
            <span className="font-medium">郵件發送方式</span>
            <select
              name="emailProvider"
              defaultValue={settings.emailProvider}
              className="h-10 w-full rounded-md border bg-background px-3"
            >
              <option value="disabled">停用郵件通知</option>
              <option value="smtp">SMTP / Gmail App Password</option>
              <option value="gmail_api">Gmail API OAuth</option>
            </select>
            <span className="block text-xs text-muted-foreground">
              選擇 SMTP 時可使用 Gmail App Password；選擇 Gmail API 時使用 OAuth Client 和 Refresh Token。
            </span>
          </label>

          <label className="block space-y-2 text-sm">
            <span className="font-medium">管理員通知郵箱</span>
            <input
              name="adminNotificationEmail"
              defaultValue={settings.adminNotificationEmail}
              placeholder="admin@example.com, ops@example.com"
              className="h-10 w-full rounded-md border bg-background px-3"
            />
            <span className="block text-xs text-muted-foreground">
              多個郵箱請用英文逗號分隔。
            </span>
          </label>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="block space-y-2 text-sm">
              <span className="font-medium">發件人名稱</span>
              <input
                name="emailFromName"
                defaultValue={settings.emailFromName}
                placeholder="B2C Store"
                className="h-10 w-full rounded-md border bg-background px-3"
              />
            </label>
            <label className="block space-y-2 text-sm">
              <span className="font-medium">發件人郵箱</span>
              <input
                name="emailFromAddress"
                type="email"
                defaultValue={settings.emailFromAddress}
                placeholder="留空則使用 MAIL_FROM"
                className="h-10 w-full rounded-md border bg-background px-3"
              />
            </label>
          </div>

          <div className="space-y-4 rounded-md border bg-muted/20 p-4">
            <div>
              <h3 className="text-sm font-semibold">SMTP / Gmail App Password</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Gmail SMTP 通常使用 smtp.gmail.com、465、SSL，密碼請使用 Gmail App Password。
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-[1fr_140px]">
              <label className="block space-y-2 text-sm">
                <span className="font-medium">SMTP 主機</span>
                <input
                  name="smtpHost"
                  defaultValue={settings.smtpHost}
                  placeholder="smtp.gmail.com"
                  className="h-10 w-full rounded-md border bg-background px-3"
                />
              </label>
              <label className="block space-y-2 text-sm">
                <span className="font-medium">端口</span>
                <input
                  name="smtpPort"
                  defaultValue={settings.smtpPort}
                  inputMode="numeric"
                  placeholder="465"
                  className="h-10 w-full rounded-md border bg-background px-3"
                />
              </label>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="block space-y-2 text-sm">
                <span className="font-medium">SMTP 賬號</span>
                <input
                  name="smtpUser"
                  defaultValue={settings.smtpUser}
                  placeholder="your@gmail.com"
                  className="h-10 w-full rounded-md border bg-background px-3"
                />
              </label>
              <label className="block space-y-2 text-sm">
                <span className="font-medium">SMTP 密碼 / Gmail App Password</span>
                {settings.hasSmtpPassword ? (
                  <span className="block rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
                    目前已保存 SMTP 密碼。留空則保留已保存密碼。
                  </span>
                ) : null}
                <input
                  name="smtpPassword"
                  type="password"
                  autoComplete="new-password"
                  placeholder={settings.hasSmtpPassword ? "留空保留已保存密碼" : "輸入 SMTP 密碼"}
                  className="h-10 w-full rounded-md border bg-background px-3"
                />
              </label>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="flex items-start gap-3 rounded-md border bg-background p-4 text-sm">
                <input
                  type="checkbox"
                  name="smtpSecure"
                  value="true"
                  defaultChecked={settings.smtpSecure}
                  className="mt-1 h-4 w-4"
                />
                <span>
                  <span className="block font-medium">使用 SSL / TLS</span>
                  <span className="block text-muted-foreground">端口 465 通常需要開啟。</span>
                </span>
              </label>
              <label className="flex items-start gap-3 rounded-md border bg-background p-4 text-sm">
                <input type="checkbox" name="clearSmtpPassword" value="true" className="mt-1 h-4 w-4" />
                <span>
                  <span className="block font-medium">清除已保存 SMTP 密碼</span>
                  <span className="block text-muted-foreground">勾選後保存會移除已保存密碼。</span>
                </span>
              </label>
            </div>
          </div>

          <div className="space-y-4 rounded-md border bg-muted/20 p-4">
            <div>
              <h3 className="text-sm font-semibold">Gmail API OAuth</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                用於 Gmail API 發信。Refresh Token 只在服務端加密保存；本頁不會顯示已保存 Token 明文。
              </p>
            </div>
            <div className="rounded-md bg-background px-3 py-2 text-xs text-muted-foreground">
              OAuth Redirect URI：<code>/api/admin/notifications/gmail/callback</code>
              <span className="ml-2">（第一版支持手動填寫 Refresh Token，OAuth 連接流程可後續接入。）</span>
            </div>
            <label className="block space-y-2 text-sm">
              <span className="font-medium">Gmail Client ID</span>
              <input
                name="gmailClientId"
                defaultValue={settings.gmailClientId}
                placeholder="Google OAuth Client ID"
                className="h-10 w-full rounded-md border bg-background px-3"
              />
            </label>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="block space-y-2 text-sm">
                <span className="font-medium">Gmail Client Secret</span>
                {settings.hasGmailClientSecret ? (
                  <span className="block rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
                    目前已保存 Client Secret。留空則保留已保存密鑰。
                  </span>
                ) : null}
                <input
                  name="gmailClientSecret"
                  type="password"
                  autoComplete="new-password"
                  placeholder={settings.hasGmailClientSecret ? "留空保留已保存密鑰" : "輸入 Client Secret"}
                  className="h-10 w-full rounded-md border bg-background px-3"
                />
              </label>
              <label className="block space-y-2 text-sm">
                <span className="font-medium">Gmail 發件郵箱</span>
                <input
                  name="gmailSenderEmail"
                  type="email"
                  defaultValue={settings.gmailSenderEmail}
                  placeholder="your@gmail.com"
                  className="h-10 w-full rounded-md border bg-background px-3"
                />
              </label>
            </div>
            <label className="block space-y-2 text-sm">
              <span className="font-medium">Gmail Refresh Token</span>
              {settings.hasGmailRefreshToken ? (
                <span className="block rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
                  目前已連接 Gmail{settings.gmailSenderEmail ? `：${settings.gmailSenderEmail}` : ""}。
                  {settings.gmailConnectedAt ? ` 連接時間：${settings.gmailConnectedAt}` : ""}
                </span>
              ) : null}
              <textarea
                name="gmailRefreshToken"
                placeholder={settings.hasGmailRefreshToken ? "留空保留已保存 Refresh Token" : "輸入 Refresh Token"}
                className="min-h-24 w-full rounded-md border bg-background px-3 py-2"
              />
            </label>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="flex items-start gap-3 rounded-md border bg-background p-4 text-sm">
                <input type="checkbox" name="clearGmailClientSecret" value="true" className="mt-1 h-4 w-4" />
                <span>
                  <span className="block font-medium">清除 Gmail Client Secret</span>
                  <span className="block text-muted-foreground">勾選後保存會移除已保存密鑰。</span>
                </span>
              </label>
              <label className="flex items-start gap-3 rounded-md border bg-background p-4 text-sm">
                <input type="checkbox" name="clearGmailRefreshToken" value="true" className="mt-1 h-4 w-4" />
                <span>
                  <span className="block font-medium">斷開 Gmail / 清除 Refresh Token</span>
                  <span className="block text-muted-foreground">勾選後保存會清除 Gmail API 授權。</span>
                </span>
              </label>
            </div>
          </div>
        </section>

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

          <div className="space-y-3">
            <h3 className="text-sm font-semibold">郵件事件</h3>
            <div className="grid gap-3 md:grid-cols-2">
              <ToggleField name="emailNotifyNewOrder" title="新訂單郵件" defaultChecked={settings.emailNotifyNewOrder} />
              <ToggleField
                name="emailNotifyNewContactMessage"
                title="新留言郵件"
                defaultChecked={settings.emailNotifyNewContactMessage}
              />
              <ToggleField
                name="emailNotifyNewUserRegistration"
                title="新用戶註冊郵件"
                defaultChecked={settings.emailNotifyNewUserRegistration}
              />
              <ToggleField
                name="emailNotifyOrderStatusChanged"
                title="訂單狀態變化郵件"
                defaultChecked={settings.emailNotifyOrderStatusChanged}
              />
              <ToggleField
                name="emailNotifyPaymentStatusChanged"
                title="支付狀態變化郵件"
                defaultChecked={settings.emailNotifyPaymentStatusChanged}
              />
              <ToggleField
                name="emailNotifyShipmentUpdated"
                title="發貨通知郵件"
                defaultChecked={settings.emailNotifyShipmentUpdated}
              />
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold">Telegram 事件</h3>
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

          startTestingTelegram(async () => {
            try {
              const result = await sendTelegramTestNotification(formData);
              if (!result.ok) {
                setErrorMessage(result.error || "測試通知發送失敗，請檢查 Bot Token 和 Chat ID。");
              }
              setStatus(result.ok ? "telegram-sent" : "telegram-error");
            } catch {
              setStatus("telegram-error");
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
        <Button type="submit" variant="outline" disabled={testingTelegram}>
          {testingTelegram ? "發送中..." : "發送測試通知"}
        </Button>
      </form>

      <form
        className="space-y-4 rounded-md border bg-card p-4"
        onSubmit={(event) => {
          event.preventDefault();
          setStatus("idle");
          setErrorMessage("");
          const formData = new FormData(event.currentTarget);

          startTestingEmail(async () => {
            try {
              const result = await sendTestEmailNotification(formData);
              if (!result.ok) {
                setErrorMessage(result.error || "測試郵件發送失敗，請檢查 SMTP 配置。");
              }
              setStatus(result.ok ? "email-sent" : "email-error");
            } catch {
              setStatus("email-error");
            }
          });
        }}
      >
        <div>
          <h2 className="text-lg font-semibold">郵件測試通知</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            請先保存管理員通知郵箱，再發送測試郵件。默認內容為 desinged by T。
          </p>
        </div>
        <label className="block space-y-2 text-sm">
          <span className="font-medium">測試收件郵箱</span>
          <input
            name="testEmail"
            defaultValue={settings.adminNotificationEmail}
            placeholder="留空則使用已保存的管理員通知郵箱"
            className="h-10 w-full rounded-md border bg-background px-3"
          />
        </label>
        <Button type="submit" variant="outline" disabled={testingEmail}>
          {testingEmail ? "發送中..." : "發送測試郵件"}
        </Button>
      </form>
    </div>
  );
}
