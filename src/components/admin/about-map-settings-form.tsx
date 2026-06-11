"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  updateAboutMapSettings
} from "@/lib/settings/about-settings-actions";
import type { AboutMapSettings } from "@/lib/settings/about-settings";

export function AboutMapSettingsForm({
  settings
}: {
  settings: AboutMapSettings;
}) {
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
            const result = await updateAboutMapSettings(formData);
            setStatus(result.ok ? "saved" : "error");
          } catch {
            setStatus("error");
          }
        });
      }}
    >
      <section className="space-y-4 rounded-md border bg-card p-4">
        <div>
          <h2 className="text-lg font-semibold">關於我們地圖設定</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            控制前端關於我們頁面是否顯示地圖模組，以及使用哪一種地圖服務商與連結。
          </p>
        </div>

        <label className="flex items-start gap-3 rounded-md border bg-muted/30 p-4 text-sm">
          <input
            type="checkbox"
            name="enabled"
            value="true"
            defaultChecked={settings.enabled}
            className="mt-1 h-4 w-4"
          />
          <span className="space-y-1">
            <span className="block font-medium">顯示地圖</span>
            <span className="block text-muted-foreground">
              開啟後，前端關於我們頁面會根據下方設定顯示地圖模組與打開地圖按鈕。
            </span>
          </span>
        </label>
      </section>

      <section className="grid gap-5 xl:grid-cols-2">
        <div className="space-y-4 rounded-md border bg-card p-4">
          <label className="block space-y-2 text-sm">
            <span className="font-medium">地圖服務商</span>
            <select
              name="provider"
              defaultValue={settings.provider}
              className="h-10 w-full rounded-md border bg-background px-3"
            >
              <option value="google">Google Maps</option>
              <option value="amap">高德地圖</option>
              <option value="baidu">百度地圖</option>
              <option value="custom">自定義地圖連結 / 嵌入地址</option>
            </select>
          </label>

          <label className="block space-y-2 text-sm">
            <span className="font-medium">地圖標題</span>
            <input
              name="title"
              defaultValue={settings.title}
              className="h-10 w-full rounded-md border bg-background px-3"
            />
          </label>

          <label className="block space-y-2 text-sm">
            <span className="font-medium">地圖說明</span>
            <textarea
              name="description"
              defaultValue={settings.description}
              rows={4}
              className="w-full rounded-md border bg-background px-3 py-2"
            />
          </label>
        </div>

        <div className="space-y-4 rounded-md border bg-card p-4">
          <label className="block space-y-2 text-sm">
            <span className="font-medium">詳細地址</span>
            <textarea
              name="address"
              defaultValue={settings.address}
              rows={4}
              placeholder="例如：上海市浦東新區某某路 100 號"
              className="w-full rounded-md border bg-background px-3 py-2"
            />
          </label>

          <label className="block space-y-2 text-sm">
            <span className="font-medium">導航連結</span>
            <input
              name="navigationUrl"
              defaultValue={settings.navigationUrl}
              placeholder="可選，自定義打開地圖 / 導航用 URL"
              className="h-10 w-full rounded-md border bg-background px-3"
            />
          </label>

          <label className="block space-y-2 text-sm">
            <span className="font-medium">地圖嵌入連結</span>
            <input
              name="embedUrl"
              defaultValue={settings.embedUrl}
              placeholder="可選，自定義 iframe src"
              className="h-10 w-full rounded-md border bg-background px-3"
            />
          </label>
        </div>
      </section>

      {status === "saved" ? (
        <p className="text-sm text-muted-foreground">關於我們地圖設定已儲存。</p>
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
