"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AdminToast } from "@/components/admin/admin-toast";
import { resetEmailSubscriptionCopy, saveEmailSubscriptionSettings } from "@/lib/settings/email-subscription-settings-actions";
import type { EmailSubscriptionSettings, SubscriptionFeedbackCopy, SubscriptionPlacementCopy } from "@/lib/settings/email-subscription-settings";

const locales = [{ id: "zh", label: "中文" }, { id: "en", label: "English" }, { id: "es", label: "Español" }, { id: "fr", label: "Français" }, { id: "ru", label: "Русский" }, { id: "ar", label: "العربية" }] as const;
const placementFields = [{ id: "title", label: "标题" }, { id: "description", label: "描述" }, { id: "placeholder", label: "输入框提示" }, { id: "buttonText", label: "按钮文字" }, { id: "privacyText", label: "辅助 / 隐私说明" }] as const;
const messageFields = [{ id: "successMessage", label: "成功提示" }, { id: "duplicateMessage", label: "重复订阅提示" }, { id: "errorMessage", label: "失败提示" }, { id: "invalidEmailMessage", label: "邮箱格式错误提示" }] as const;
type Tab = "display" | "home" | "footer" | "blogPost" | "messages";

function LocalizedEditor({ group, values, feedback = false }: { group: "home" | "footer" | "blogPost" | "messages"; values: SubscriptionPlacementCopy | SubscriptionFeedbackCopy; feedback?: boolean }) {
  const fields = feedback ? messageFields : placementFields;
  return <div className="space-y-4">{locales.map((locale) => <details key={locale.id} className="rounded-md border" open={locale.id === "zh"}><summary className="cursor-pointer px-4 py-3 font-medium">{locale.label}</summary><div className="grid gap-4 border-t p-4 sm:grid-cols-2">{fields.map((field) => {
    const value = values[field.id as keyof typeof values] as Record<string, string>;
    const multiline = field.id === "description" || field.id === "privacyText";
    const helper = field.id === "description" ? "留空则不显示描述。" : field.id === "privacyText" ? "留空则不显示辅助/隐私说明。" : "留空时将使用推荐默认文案。";
    return <label key={field.id} className="space-y-1 text-sm"><span>{field.label}</span>{multiline ? <textarea name={`${group}.${field.id}.${locale.id}`} defaultValue={value[locale.id]} rows={3} className="w-full rounded-md border bg-background p-3" /> : <input name={`${group}.${field.id}.${locale.id}`} defaultValue={value[locale.id]} className="h-10 w-full rounded-md border bg-background px-3" />}<span className="block text-xs text-muted-foreground">{helper}</span></label>;
  })}</div></details>)}</div>;
}

export function EmailSubscriptionSettingsForm({ settings }: { settings: EmailSubscriptionSettings }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [activeTab, setActiveTab] = useState<Tab>("display");
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [toast, setToast] = useState<{ id: number; type: "success" | "error"; message: string } | null>(null);
  const tabs: Array<{ id: Tab; label: string }> = [{ id: "display", label: "显示设置" }, { id: "home", label: "首页文案" }, { id: "footer", label: "Footer 文案" }, { id: "blogPost", label: "Blog 文案" }, { id: "messages", label: "提示文案" }];

  return <form className="space-y-6 rounded-xl border bg-card p-5" onSubmit={(event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(async () => {
      try {
        const result = await saveEmailSubscriptionSettings(data);
        setToast({ id: Date.now(), type: result.ok ? "success" : "error", message: result.ok ? "邮件订阅设置已保存" : "保存失败，请稍后重试" });
      } catch {
        setToast({ id: Date.now(), type: "error", message: "保存失败，请稍后重试" });
      }
    });
  }}>
    {toast ? <AdminToast key={toast.id} type={toast.type} message={toast.message} /> : null}
    <div><h2 className="text-xl font-semibold">订阅设置</h2><p className="mt-1 text-sm text-muted-foreground">分别管理首页、Footer 和 Blog 文章页的展示与文案。Gmail API 群发将在后续版本支持。</p></div>
    <div className="flex flex-wrap gap-2 border-b pb-4" role="tablist">{tabs.map((tab) => <button key={tab.id} type="button" role="tab" aria-selected={activeTab === tab.id} onClick={() => setActiveTab(tab.id)} className={`rounded-md px-3 py-2 text-sm font-medium transition ${activeTab === tab.id ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>{tab.label}</button>)}</div>

    <div className={activeTab === "display" ? "space-y-5" : "hidden"}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[["enabled", "启用邮件订阅"], ["showOnHome", "首页显示订阅框"], ["showOnFooter", "Footer 显示订阅框"], ["showOnBlogPost", "Blog 文章页显示订阅框"], ["requireDoubleOptIn", "需要邮件确认（预留）"]].map(([name, label]) => <label key={name} className="flex items-center gap-2 rounded-md border p-3 text-sm"><input type="checkbox" name={name} defaultChecked={settings[name as keyof EmailSubscriptionSettings] === true} />{label}</label>)}</div>
      <fieldset className="rounded-md border p-4"><legend className="px-2 font-medium">Footer 显示方式</legend><div className="mt-2 grid gap-3 sm:grid-cols-2 xl:grid-cols-3"><label className="flex cursor-pointer gap-3 rounded-md border p-4"><input type="radio" name="footerDisplayMode" value="banner" defaultChecked={settings.footerDisplayMode === "banner"} /><span><strong className="block text-sm">Footer 顶部横幅</strong><span className="mt-1 block text-xs text-muted-foreground">位于 Footer 栏目上方，桌面端左右双栏展示。</span></span></label><label className="flex cursor-pointer gap-3 rounded-md border p-4"><input type="radio" name="footerDisplayMode" value="compact" defaultChecked={settings.footerDisplayMode === "compact"} /><span><strong className="block text-sm">Footer 第一列下方</strong><span className="mt-1 block text-xs text-muted-foreground">作为第一列中的轻量订阅表单。</span></span></label><label className="flex cursor-pointer gap-3 rounded-md border p-4"><input type="radio" name="footerDisplayMode" value="column" defaultChecked={settings.footerDisplayMode === "column"} /><span><strong className="block text-sm">Footer 独立栏目</strong><span className="mt-1 block text-xs text-muted-foreground">作为 Footer 最后一列，订阅区比普通链接列稍宽。</span></span></label></div></fieldset>
    </div>
    <div className={activeTab === "home" ? "block" : "hidden"}><LocalizedEditor group="home" values={settings.home} /></div>
    <div className={activeTab === "footer" ? "block" : "hidden"}><LocalizedEditor group="footer" values={settings.footer} /></div>
    <div className={activeTab === "blogPost" ? "block" : "hidden"}><LocalizedEditor group="blogPost" values={settings.blogPost} /></div>
    <div className={activeTab === "messages" ? "block" : "hidden"}><LocalizedEditor group="messages" values={settings.messages} feedback /></div>
    <div className="flex flex-wrap gap-3"><button type="submit" disabled={pending} className="h-11 rounded-md bg-primary px-5 font-medium text-primary-foreground disabled:opacity-60">{pending ? "保存中…" : "保存设置"}</button><button type="button" disabled={pending} onClick={() => setShowResetConfirm(true)} className="h-11 rounded-md border px-5 font-medium hover:bg-muted disabled:opacity-60">重置为推荐默认文案</button></div>
    {showResetConfirm ? <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/45 p-4"><div role="dialog" aria-modal="true" aria-labelledby="reset-subscription-copy-title" className="w-full max-w-lg rounded-xl border bg-card p-6 shadow-xl"><h3 id="reset-subscription-copy-title" className="text-lg font-semibold">重置为推荐默认文案？</h3><p className="mt-3 text-sm leading-6 text-muted-foreground">这会将首页、Footer、Blog 和提示文案恢复为推荐默认文案，不会影响订阅者数据和显示开关。是否继续？</p><div className="mt-6 flex flex-wrap justify-end gap-3"><button type="button" disabled={pending} onClick={() => setShowResetConfirm(false)} className="h-10 rounded-md border px-4 hover:bg-muted">取消</button><button type="button" disabled={pending} onClick={() => startTransition(async () => { try { const result = await resetEmailSubscriptionCopy(); setToast({ id: Date.now(), type: result.ok ? "success" : "error", message: result.ok ? "推荐默认文案已恢复" : "重置失败，请稍后重试" }); if (result.ok) router.refresh(); } catch { setToast({ id: Date.now(), type: "error", message: "重置失败，请稍后重试" }); } finally { setShowResetConfirm(false); } })} className="h-10 rounded-md bg-primary px-4 font-medium text-primary-foreground disabled:opacity-60">{pending ? "重置中…" : "确认重置"}</button></div></div></div> : null}
  </form>;
}
