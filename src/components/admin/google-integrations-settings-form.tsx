"use client";

import { useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { saveGoogleIntegrationsSettings } from "@/lib/settings/google-integrations-settings-actions";
import type { GoogleIntegrationsSettings } from "@/lib/settings/google-integrations-settings";

type Status = "idle" | "success" | "error";

const inputClass = "h-10 w-full rounded-md border bg-background px-3";

function CheckboxField({
  name,
  title,
  defaultChecked,
  description
}: {
  name: string;
  title: string;
  defaultChecked: boolean;
  description?: string;
}) {
  return (
    <label className="flex items-start gap-3 rounded-md border bg-muted/30 p-4 text-sm">
      <input type="checkbox" name={name} value="true" defaultChecked={defaultChecked} className="mt-1 h-4 w-4" />
      <span>
        <span className="block font-medium">{title}</span>
        {description ? <span className="mt-1 block text-muted-foreground">{description}</span> : null}
      </span>
    </label>
  );
}

function messageForError(error?: string) {
  if (error === "invalid_ga4_measurement_id") {
    return "GA4 Measurement ID 必須以 G- 開頭，例如 G-XXXXXXXXXX。";
  }

  if (error === "missing_ga4_measurement_id") {
    return "啟用 GA4 Tracking 時，請填寫 GA4 Measurement ID。";
  }

  return "Google 工具設置保存失敗，請稍後再試。";
}

export function GoogleIntegrationsSettingsForm({ settings }: { settings: GoogleIntegrationsSettings }) {
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  return (
    <div className="space-y-6">
      <AdminToast
        type={status === "error" ? "error" : "success"}
        message={
          status === "success"
            ? "Google 工具設置已保存。"
            : status === "error"
              ? message || "Google 工具設置保存失敗，請稍後再試。"
              : ""
        }
      />
      <form
        className="space-y-6"
        onSubmit={(event) => {
          event.preventDefault();
          const formData = new FormData(event.currentTarget);
          setStatus("idle");
          startTransition(async () => {
            const result = await saveGoogleIntegrationsSettings(formData);
            if (!result.ok) {
              setMessage(messageForError(result.error));
              setStatus("error");
              return;
            }
            setStatus("success");
          });
        }}
      >
        <section className="space-y-4 rounded-xl border bg-card p-5">
          <div>
            <h2 className="text-xl font-semibold">Google 工具</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              配置 Google Search Console 驗證與 GA4 基礎頁面訪問統計。这里只保存 verification content 和 Measurement ID，不支持自定義 script。
            </p>
          </div>

          <label className="block space-y-2 text-sm">
            <span className="font-medium">Google Search Console Verification Code</span>
            <input
              name="googleSearchConsoleVerificationCode"
              defaultValue={settings.searchConsole.verificationCode}
              className={inputClass}
              placeholder='abc123xyz，或完整 <meta name="google-site-verification" content="abc123xyz" />'
            />
            <span className="block text-xs text-muted-foreground">
              可以粘貼完整 meta tag，保存時會自動提取 content 值；留空則前台不輸出驗證 meta。
            </span>
          </label>

          <div className="grid gap-4 md:grid-cols-2">
            <CheckboxField
              name="ga4Enabled"
              title="Enable GA4 Tracking"
              defaultChecked={settings.analytics.enabled}
              description="啟用後，生產環境前台會加載 Google tag。"
            />
            <CheckboxField
              name="ga4TrackAdminVisits"
              title="Track Admin Visits"
              defaultChecked={settings.analytics.trackAdminVisits}
              description="默認關閉，避免把後台管理訪問計入 GA4。"
            />
          </div>

          <label className="block space-y-2 text-sm">
            <span className="font-medium">GA4 Measurement ID</span>
            <input name="ga4MeasurementId" defaultValue={settings.analytics.measurementId} className={inputClass} placeholder="G-XXXXXXXXXX" />
            <span className="block text-xs text-muted-foreground">
              只允許 G- 開頭的 GA4 Measurement ID。不要粘貼完整 Google tag script。
            </span>
          </label>
        </section>

        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-10 items-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? "保存中..." : "保存 Google 工具設置"}
        </button>
      </form>
    </div>
  );
}
