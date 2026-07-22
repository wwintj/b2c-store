"use client";

import { useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import {
  saveAnalyticsSettings,
  saveProductStructuredDataSettings,
  saveSearchConsoleSettings
} from "@/lib/settings/google-integrations-settings-actions";
import type { GoogleIntegrationsSettings } from "@/lib/settings/google-integrations-settings";

const inputClass = "h-10 w-full rounded-md border bg-background px-3 text-sm";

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
      <input type="checkbox" name={name} value="true" defaultChecked={defaultChecked} className="mt-0.5 h-4 w-4" />
      <span>
        <span className="block font-medium">{title}</span>
        {description ? <span className="mt-1 block text-muted-foreground">{description}</span> : null}
      </span>
    </label>
  );
}

function useSectionSave(successMessage: string) {
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  function submit(action: (formData: FormData) => Promise<{ ok: boolean; error?: string }>, formData: FormData) {
    setFeedback(null);
    startTransition(async () => {
      try {
        const result = await action(formData);
        if (!result.ok) {
          const message = result.error === "invalid_ga4_measurement_id"
            ? "GA4 衡量 ID 必须以 G- 开头，例如 G-XXXXXXXXXX。"
            : result.error === "missing_ga4_measurement_id"
              ? "启用 GA4 时必须填写衡量 ID。"
              : "保存失败，请稍后重试。";
          setFeedback({ type: "error", message });
          return;
        }
        setFeedback({ type: "success", message: successMessage });
      } catch {
        setFeedback({ type: "error", message: "保存失败，请稍后重试。" });
      }
    });
  }

  return { pending, feedback, submit };
}

function SaveButton({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex h-10 items-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? "保存中..." : children}
    </button>
  );
}

export function ProductStructuredDataSettingsForm({ settings }: { settings: GoogleIntegrationsSettings }) {
  const save = useSectionSave("产品结构化数据设置已保存。");

  return (
    <form
      className="space-y-5 rounded-xl border bg-card p-5"
      onSubmit={(event) => {
        event.preventDefault();
        save.submit(saveProductStructuredDataSettings, new FormData(event.currentTarget));
      }}
    >
      <AdminToast type={save.feedback?.type} message={save.feedback?.message} />
      <div>
        <h2 className="text-xl font-semibold">产品结构化数据</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          控制产品 JSON-LD 的输出模式。B2B 询盘模式不会伪造价格、评分或物流字段。
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="block space-y-2 text-sm">
          <span className="font-medium">结构化数据模式</span>
          <select name="productStructuredDataMode" defaultValue={settings.productStructuredData.mode} className={inputClass}>
            <option value="auto">自动（跟随购物车开关）</option>
            <option value="inquiry">B2B 询盘（仅基础 Product）</option>
            <option value="ecommerce">B2C 电商（符合条件时输出 Offer）</option>
          </select>
        </label>
        <CheckboxField
          name="enableProductJsonLd"
          title="启用 Product JSON-LD"
          defaultChecked={settings.productStructuredData.enableProductJsonLd}
          description="关闭后产品详情页不输出 Product JSON-LD。"
        />
      </div>
      <SaveButton pending={save.pending}>保存结构化数据设置</SaveButton>
    </form>
  );
}

export function SearchConsoleSettingsForm({ settings }: { settings: GoogleIntegrationsSettings }) {
  const save = useSectionSave("Google Search Console 验证设置已保存。");

  return (
    <form
      className="space-y-5 rounded-xl border bg-card p-5"
      onSubmit={(event) => {
        event.preventDefault();
        save.submit(saveSearchConsoleSettings, new FormData(event.currentTarget));
      }}
    >
      <AdminToast type={save.feedback?.type} message={save.feedback?.message} />
      <div>
        <h2 className="text-xl font-semibold">Google Search Console</h2>
        <p className="mt-1 text-sm text-muted-foreground">保存验证 content 值，不会执行任何外部网络请求。</p>
      </div>
      <label className="block space-y-2 text-sm">
        <span className="font-medium">Google 验证码</span>
        <input
          name="googleSearchConsoleVerificationCode"
          defaultValue={settings.searchConsole.verificationCode}
          className={inputClass}
          placeholder='可粘贴 content 值或完整 meta 标签'
        />
        <span className="block text-xs text-muted-foreground">留空保存会停止输出 Google 验证 meta。</span>
      </label>
      <SaveButton pending={save.pending}>保存 Google 验证设置</SaveButton>
    </form>
  );
}

export function AnalyticsSettingsForm({ settings }: { settings: GoogleIntegrationsSettings }) {
  const save = useSectionSave("数据统计设置已保存。");

  return (
    <form
      className="space-y-5 rounded-xl border bg-card p-5"
      onSubmit={(event) => {
        event.preventDefault();
        save.submit(saveAnalyticsSettings, new FormData(event.currentTarget));
      }}
    >
      <AdminToast type={save.feedback?.type} message={save.feedback?.message} />
      <div>
        <h2 className="text-xl font-semibold">Google Analytics 4</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          GA4 是可选的数据统计集成，未配置不会影响站点 SEO 分数或上线判断。
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <CheckboxField
          name="ga4Enabled"
          title="启用 GA4 统计"
          defaultChecked={settings.analytics.enabled}
          description="仅在前台生产环境加载 Google tag。"
        />
        <CheckboxField
          name="ga4TrackAdminVisits"
          title="统计后台访问"
          defaultChecked={settings.analytics.trackAdminVisits}
          description="默认关闭，避免把后台管理访问计入统计。"
        />
      </div>
      <label className="block space-y-2 text-sm">
        <span className="font-medium">GA4 衡量 ID</span>
        <input name="ga4MeasurementId" defaultValue={settings.analytics.measurementId} className={inputClass} placeholder="G-XXXXXXXXXX" />
        <span className="block text-xs text-muted-foreground">只填写 G- 开头的 ID，不要粘贴完整脚本。</span>
      </label>
      <SaveButton pending={save.pending}>保存数据统计设置</SaveButton>
    </form>
  );
}
