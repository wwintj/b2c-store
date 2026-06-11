"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { countryCallingCodes } from "@/lib/country-calling-codes";
import { updateContactSettings } from "@/lib/settings/contact-settings-actions";
import type { ContactSettings } from "@/lib/settings/contact-settings";

export function ContactSettingsForm({
  settings
}: {
  settings: ContactSettings;
}) {
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="space-y-5"
      encType="multipart/form-data"
      onSubmit={(event) => {
        event.preventDefault();
        setStatus("idle");

        const formData = new FormData(event.currentTarget);
        startTransition(async () => {
          try {
            const result = await updateContactSettings(formData);
            setStatus(result.ok ? "saved" : "error");
          } catch {
            setStatus("error");
          }
        });
      }}
    >
      <section className="space-y-4 rounded-md border bg-card p-4">
        <div>
          <h2 className="text-lg font-semibold">聯絡我們設定</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            管理前端聯絡我們頁面的公司資訊、表單開關與留言成功提示文案。
          </p>
        </div>

        <div className="grid gap-4 xl:grid-cols-2">
          <label className="flex items-start gap-3 rounded-md border bg-muted/30 p-4 text-sm">
            <input
              type="checkbox"
              name="formEnabled"
              value="true"
              defaultChecked={settings.formEnabled}
              className="mt-1 h-4 w-4"
            />
            <span className="space-y-1">
              <span className="block font-medium">開啟聯絡表單</span>
              <span className="block text-muted-foreground">
                開啟後，前端聯絡我們頁面顯示可提交的留言表單；關閉後只顯示聯絡方式。
              </span>
            </span>
          </label>

          <label className="flex items-start gap-3 rounded-md border bg-muted/30 p-4 text-sm">
            <input
              type="checkbox"
              name="notificationEnabled"
              value="true"
              defaultChecked={settings.notificationEnabled}
              className="mt-1 h-4 w-4"
            />
            <span className="space-y-1">
              <span className="block font-medium">開啟留言通知</span>
              <span className="block text-muted-foreground">
                第一版僅保存設定並在環境變數完整時嘗試發信；即使發信失敗，留言也會照常入庫。
              </span>
            </span>
          </label>
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-2">
        <div className="space-y-4 rounded-md border bg-card p-4">
          <label className="block space-y-2 text-sm">
            <span className="font-medium">公司名稱</span>
            <input
              name="companyName"
              defaultValue={settings.companyName}
              className="h-10 w-full rounded-md border bg-background px-3"
            />
          </label>

          <label className="block space-y-2 text-sm">
            <span className="font-medium">對外聯絡郵箱</span>
            <input
              name="contactEmail"
              defaultValue={settings.contactEmail}
              className="h-10 w-full rounded-md border bg-background px-3"
            />
          </label>

          <div className="space-y-2 text-sm">
            <span className="font-medium">聯絡電話</span>
            <div className="grid gap-3 sm:grid-cols-[180px_minmax(0,1fr)]">
              <select
                name="phoneCountryCode"
                defaultValue={settings.phoneCountryCode}
                className="h-10 w-full rounded-md border bg-background px-3"
              >
                {countryCallingCodes.map((option) => (
                  <option key={`${option.name}-${option.code}`} value={option.code}>
                    {option.name} {option.code}
                  </option>
                ))}
              </select>
              <input
                name="phoneNumber"
                defaultValue={settings.phoneNumber}
                className="h-10 w-full rounded-md border bg-background px-3"
              />
            </div>
          </div>

          <div className="space-y-2 text-sm">
            <span className="font-medium">WhatsApp</span>
            <div className="grid gap-3 sm:grid-cols-[180px_minmax(0,1fr)]">
              <select
                name="whatsappCountryCode"
                defaultValue={settings.whatsappCountryCode}
                className="h-10 w-full rounded-md border bg-background px-3"
              >
                {countryCallingCodes.map((option) => (
                  <option key={`whatsapp-${option.name}-${option.code}`} value={option.code}>
                    {option.name} {option.code}
                  </option>
                ))}
              </select>
              <input
                name="whatsappNumber"
                defaultValue={settings.whatsappNumber}
                className="h-10 w-full rounded-md border bg-background px-3"
              />
            </div>
          </div>

          <label className="block space-y-2 text-sm">
            <span className="font-medium">WhatsApp 預設訊息</span>
            <textarea
              name="whatsappMessage"
              defaultValue={settings.whatsappMessage}
              rows={3}
              className="w-full rounded-md border bg-background px-3 py-2"
            />
          </label>
        </div>

        <div className="space-y-4 rounded-md border bg-card p-4">
          <label className="block space-y-2 text-sm">
            <span className="font-medium">收件郵箱</span>
            <input
              name="recipientEmail"
              defaultValue={settings.recipientEmail}
              placeholder="開啟通知後用於接收留言提醒"
              className="h-10 w-full rounded-md border bg-background px-3"
            />
          </label>

          <label className="block space-y-2 text-sm">
            <span className="font-medium">地址</span>
            <textarea
              name="address"
              defaultValue={settings.address}
              rows={4}
              className="w-full rounded-md border bg-background px-3 py-2"
            />
          </label>

          <label className="block space-y-2 text-sm">
            <span className="font-medium">營業時間</span>
            <textarea
              name="businessHours"
              defaultValue={settings.businessHours}
              rows={3}
              className="w-full rounded-md border bg-background px-3 py-2"
            />
          </label>

          <label className="block space-y-2 text-sm">
            <span className="font-medium">微信號</span>
            <input
              name="wechatId"
              defaultValue={settings.wechatId}
              className="h-10 w-full rounded-md border bg-background px-3"
            />
          </label>

          <div className="space-y-2 text-sm">
            <span className="font-medium">微信二維碼</span>
            <input
              type="file"
              name="wechatQr"
              accept=".jpg,.jpeg,.png,.webp,.svg,image/jpeg,image/png,image/webp,image/svg+xml"
              className="block w-full text-sm"
            />
            {settings.wechatQrUrl ? (
              <div className="space-y-3 rounded-md border bg-muted/20 p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={settings.wechatQrUrl}
                  alt="當前微信二維碼"
                  className="h-40 w-40 rounded-md border object-contain"
                />
                <label className="flex items-center gap-2 text-sm text-muted-foreground">
                  <input type="checkbox" name="clearWechatQr" value="true" className="h-4 w-4" />
                  清除當前微信二維碼
                </label>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">尚未上傳微信二維碼。</p>
            )}
          </div>

          <label className="block space-y-2 text-sm">
            <span className="font-medium">提交成功提示</span>
            <textarea
              name="successMessage"
              defaultValue={settings.successMessage}
              rows={3}
              className="w-full rounded-md border bg-background px-3 py-2"
            />
          </label>
        </div>
      </section>

      {status === "saved" ? (
        <p className="text-sm text-muted-foreground">聯絡我們設定已儲存。</p>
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
