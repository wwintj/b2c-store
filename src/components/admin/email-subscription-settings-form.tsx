"use client";

import { useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { saveEmailSubscriptionSettings } from "@/lib/settings/email-subscription-settings-actions";
import type { EmailSubscriptionSettings } from "@/lib/settings/email-subscription-settings";

const locales = [{ id: "zh", label: "中文" }, { id: "en", label: "English" }, { id: "es", label: "Español" }, { id: "fr", label: "Français" }, { id: "ru", label: "Русский" }, { id: "ar", label: "العربية" }] as const;
const fields = [{ id: "title", label: "标题" }, { id: "description", label: "描述" }, { id: "placeholder", label: "输入框提示" }, { id: "buttonText", label: "按钮文字" }, { id: "successMessage", label: "成功提示" }, { id: "duplicateMessage", label: "重复订阅提示" }, { id: "errorMessage", label: "失败提示" }, { id: "privacyText", label: "隐私说明" }] as const;

export function EmailSubscriptionSettingsForm({ settings }: { settings: EmailSubscriptionSettings }) {
  const [pending, startTransition] = useTransition();
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);
  return <form className="space-y-6 rounded-xl border bg-card p-5" onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); startTransition(async () => { try { const result = await saveEmailSubscriptionSettings(data); setToast({ type: result.ok ? "success" : "error", message: result.ok ? "邮件订阅设置已保存。" : "保存失败。" }); } catch { setToast({ type: "error", message: "保存失败，请稍后再试。" }); } }); }}>
    <AdminToast type={toast?.type} message={toast?.message} />
    <div><h2 className="text-xl font-semibold">订阅设置</h2><p className="mt-1 text-sm text-muted-foreground">Gmail API 群发将在后续版本支持；当前模块用于收集和管理订阅者。</p></div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[["enabled", "启用邮件订阅"], ["showOnHome", "首页显示"], ["showOnFooter", "Footer 显示"], ["showOnBlogPost", "Blog 文章页显示"], ["requireDoubleOptIn", "需要邮件确认（预留）"]].map(([name, label]) => <label key={name} className="flex items-center gap-2 rounded-md border p-3 text-sm"><input type="checkbox" name={name} defaultChecked={settings[name as keyof EmailSubscriptionSettings] === true} />{label}</label>)}</div>
    <div className="space-y-4">{locales.map((locale) => <details key={locale.id} className="rounded-md border" open={locale.id === "zh"}><summary className="cursor-pointer px-4 py-3 font-medium">{locale.label}</summary><div className="grid gap-4 border-t p-4 sm:grid-cols-2">{fields.map((field) => <label key={field.id} className="space-y-1 text-sm"><span>{field.label}</span>{field.id === "description" || field.id === "privacyText" ? <textarea name={`${field.id}.${locale.id}`} defaultValue={settings[field.id][locale.id]} rows={3} className="w-full rounded-md border bg-background p-3" /> : <input name={`${field.id}.${locale.id}`} defaultValue={settings[field.id][locale.id]} className="h-10 w-full rounded-md border bg-background px-3" />}</label>)}</div></details>)}</div>
    <button type="submit" disabled={pending} className="h-11 rounded-md bg-primary px-5 font-medium text-primary-foreground disabled:opacity-60">{pending ? "保存中…" : "保存设置"}</button>
  </form>;
}
