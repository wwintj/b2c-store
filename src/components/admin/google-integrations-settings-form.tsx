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
    return "启用 GA4 Tracking 时，请填写 GA4 Measurement ID。";
  }

  return "Google 工具设置保存失败，请稍后再试。";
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
            ? "Google 工具设置已保存。"
            : status === "error"
              ? message || "Google 工具设置保存失败，请稍后再试。"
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
              配置 Google Search Console 验证与 GA4 基础页面访问统计。这里只保存 verification content 和 Measurement ID，不支持自定义 script。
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
              description="启用后，生产环境前台会加载 Google tag。"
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

        <section className="space-y-4 rounded-xl border bg-card p-5">
          <div>
            <h2 className="text-xl font-semibold">产品结构化数据模式</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              B2B 询盘模式只输出基础 Product 结构化数据，不输出价格、物流、退货、评分等字段。B2C 电商模式只有购物车开启且价格可见时才输出 Offer。不要填写或伪造 GTIN、评分或评论。
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="block space-y-2 text-sm">
              <span className="font-medium">Structured Data Mode</span>
              <select name="productStructuredDataMode" defaultValue={settings.productStructuredData.mode} className={inputClass}>
                <option value="auto">Auto（跟随购物车开关）</option>
                <option value="inquiry">B2B Inquiry（只输出基础 Product）</option>
                <option value="ecommerce">B2C Ecommerce（允许输出 Offer）</option>
              </select>
              <span className="block text-xs text-muted-foreground">
                Auto：购物车关闭时按 B2B Inquiry，购物车开启时按 B2C Ecommerce。
              </span>
            </label>
            <CheckboxField
              name="enableProductJsonLd"
              title="Enable Product JSON-LD"
              defaultChecked={settings.productStructuredData.enableProductJsonLd}
              description="关闭后产品详情页不输出 Product JSON-LD。"
            />
          </div>
        </section>

        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-10 items-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? "保存中..." : "保存 Google 工具设置"}
        </button>
      </form>
    </div>
  );
}
