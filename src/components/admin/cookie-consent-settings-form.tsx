"use client";

import { useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { useAdminUnsavedChanges } from "@/components/admin/unsaved-changes-provider";
import { UnsavedStatusIndicator } from "@/components/admin/unsaved-status-indicator";
import { saveCookieConsentSettings } from "@/lib/settings/cookie-consent-settings-actions";
import type { CookieConsentSettings } from "@/lib/settings/cookie-consent-settings";

type Status = "idle" | "success" | "error";

const inputClass = "h-10 w-full rounded-md border bg-background px-3";

function CheckboxField({
  name,
  title,
  defaultChecked,
  disabled = false,
  description
}: {
  name: string;
  title: string;
  defaultChecked: boolean;
  disabled?: boolean;
  description?: string;
}) {
  return (
    <label className="flex items-start gap-3 rounded-md border bg-muted/30 p-4 text-sm">
      <input type="checkbox" name={name} value="true" defaultChecked={defaultChecked} disabled={disabled} className="mt-1 h-4 w-4" />
      <span>
        <span className="block font-medium">{title}</span>
        {description ? <span className="mt-1 block text-muted-foreground">{description}</span> : null}
      </span>
    </label>
  );
}

function messageForError(error?: string) {
  if (error === "invalid_version") return "同意版本必须是正整数。";
  if (error === "invalid_privacy_policy_url") return "隐私政策 URL 必须是站内路径或 http/https URL。";
  if (error === "invalid_cookie_policy_url") return "Cookie 政策 URL 必须是站内路径或 http/https URL。";
  return "Cookie 同意设置保存失败，请稍后重试。";
}

export function CookieConsentSettingsForm({ settings }: { settings: CookieConsentSettings }) {
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const { hasUnsavedChanges, setHasUnsavedChanges } = useAdminUnsavedChanges();

  return (
    <div className="space-y-6">
      <AdminToast
        type={status === "error" ? "error" : "success"}
        message={
          status === "success"
            ? "Cookie 同意设置已保存。"
            : status === "error"
              ? message || "Cookie 同意设置保存失败，请稍后重试。"
              : ""
        }
      />

      <form
        className="space-y-6"
        onChange={() => setHasUnsavedChanges(true)}
        onSubmit={(event) => {
          event.preventDefault();
          const formData = new FormData(event.currentTarget);
          setStatus("idle");
          startTransition(async () => {
            const result = await saveCookieConsentSettings(formData);
            if (!result.ok) {
              setMessage(messageForError(result.error));
              setStatus("error");
              return;
            }
            setHasUnsavedChanges(false);
            setStatus("success");
          });
        }}
      >
        <section className="space-y-4 rounded-xl border bg-card p-5">
          <div>
            <h2 className="text-xl font-semibold">Cookie 同意提示</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              控制前台 Cookie 提示，以及 GA4 等分析脚本是否需要在访客同意后才加载。
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <CheckboxField
              name="enabled"
              title="启用 Cookie 同意提示"
              defaultChecked={settings.enabled}
              description="默认关闭。启用后，前台会显示 Cookie 提示并按访客偏好控制 GA4。"
            />
            <label className="block space-y-2 text-sm">
              <span className="font-medium">同意版本</span>
              <input type="number" name="version" min={1} required defaultValue={settings.version} className={inputClass} />
              <span className="block text-xs text-muted-foreground">版本升高后，访客需要重新选择 Cookie 偏好。</span>
            </label>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <CheckboxField name="showRejectButton" title="显示拒绝按钮" defaultChecked={settings.showRejectButton} />
            <CheckboxField name="showManageButton" title="显示管理偏好按钮" defaultChecked={settings.showManageButton} />
          </div>

          <details className="rounded-md border bg-muted/20 p-4">
            <summary className="cursor-pointer font-medium">高级自定义政策链接</summary>
            <p className="mt-2 text-xs text-muted-foreground">
              通常无需填写。留空时自动使用站内隐私政策和 Cookie 政策；填写后优先使用自定义 URL。
            </p>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <label className="block space-y-2 text-sm">
                <span className="font-medium">隐私政策 URL</span>
                <input name="privacyPolicyUrl" defaultValue={settings.privacyPolicyUrl} className={inputClass} placeholder="/privacy-policy" />
              </label>
              <label className="block space-y-2 text-sm">
                <span className="font-medium">Cookie 政策 URL</span>
                <input name="cookiePolicyUrl" defaultValue={settings.cookiePolicyUrl} className={inputClass} placeholder="/cookie-policy" />
              </label>
            </div>
          </details>
        </section>

        <section className="space-y-4 rounded-xl border bg-card p-5">
          <div>
            <h2 className="text-xl font-semibold">Cookie 分类</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              必要 Cookie 始终启用且不可关闭。分析和营销 Cookie 默认不应预先同意。
            </p>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <CheckboxField
              name="necessaryEnabled"
              title="必要 Cookie"
              defaultChecked
              disabled
              description="用于安全、语言、登录、购物车等核心功能，始终启用。"
            />
            <div className="space-y-3 rounded-md border bg-muted/20 p-4">
              <CheckboxField name="analyticsEnabled" title="启用分析 Cookie" defaultChecked={settings.categories.analytics.enabled} />
              <CheckboxField name="analyticsDefaultAccepted" title="默认同意分析 Cookie" defaultChecked={settings.categories.analytics.defaultAccepted} description="建议保持关闭。访客同意后 GA4 才加载。" />
            </div>
            <div className="space-y-3 rounded-md border bg-muted/20 p-4">
              <CheckboxField name="marketingEnabled" title="启用营销 Cookie" defaultChecked={settings.categories.marketing.enabled} />
              <CheckboxField name="marketingDefaultAccepted" title="默认同意营销 Cookie" defaultChecked={settings.categories.marketing.defaultAccepted} description="当前仅保存偏好，不自动加载营销脚本。" />
            </div>
          </div>
        </section>

        <div className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-background p-3 shadow-md">
          <UnsavedStatusIndicator isDirty={hasUnsavedChanges} isSaving={pending} saveStatus={status === "success" ? "saved" : status === "error" ? "error" : "idle"} />
          <button
            type="submit"
            disabled={pending}
            className="inline-flex h-10 items-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pending ? "保存中..." : "保存 Cookie 同意设置"}
          </button>
        </div>
      </form>
    </div>
  );
}
