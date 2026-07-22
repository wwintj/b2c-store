"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AdminToast } from "@/components/admin/admin-toast";
import { useAdminUnsavedChanges } from "@/components/admin/unsaved-changes-provider";
import { UnsavedStatusIndicator } from "@/components/admin/unsaved-status-indicator";
import { generateEmailSubscriptionLocalizationDraft } from "@/lib/settings/email-subscription-ai-actions";
import {
  applyEmailSubscriptionLocalizationDraft,
  getEmailSubscriptionLocaleStatus,
  hasFillableEmailSubscriptionFields,
  readEmailSubscriptionLocaleValues,
  requiredEmailSubscriptionFields,
  type EmailSubscriptionApplyMode,
  type EmailSubscriptionCopyGroup,
  type EmailSubscriptionLocalizationDraft
} from "@/lib/email-subscription-localization";
import { resetEmailSubscriptionCopy, saveEmailSubscriptionSettings } from "@/lib/settings/email-subscription-settings-actions";
import type { PublicAiLocalizationSettings } from "@/lib/settings/ai-localization-settings";
import {
  subscriptionLocales,
  type EmailSubscriptionSettings,
  type SubscriptionFeedbackCopy,
  type SubscriptionPlacementCopy
} from "@/lib/settings/email-subscription-settings";
import type { Locale } from "@/i18n/routing";

const locales: Array<{ id: Locale; label: string }> = [{ id: "zh", label: "中文" }, { id: "en", label: "English" }, { id: "es", label: "Español" }, { id: "fr", label: "Français" }, { id: "ru", label: "Русский" }, { id: "ar", label: "العربية" }];
const placementFields = [{ id: "title", label: "标题" }, { id: "description", label: "描述" }, { id: "placeholder", label: "输入框提示" }, { id: "buttonText", label: "按钮文字" }, { id: "privacyText", label: "辅助 / 隐私说明" }] as const;
const messageFields = [{ id: "successMessage", label: "成功提示" }, { id: "duplicateMessage", label: "重复订阅提示" }, { id: "errorMessage", label: "失败提示" }, { id: "invalidEmailMessage", label: "邮箱格式错误提示" }] as const;
type Tab = "display" | EmailSubscriptionCopyGroup;
type ToastState = { id: number; type: "success" | "error"; message: string } | null;
const unsavedSource = "email-subscription-settings";

function toFormData(settings: EmailSubscriptionSettings) {
  const data = new FormData();
  for (const key of ["enabled", "showOnHome", "showOnFooter", "showOnBlogPost", "requireDoubleOptIn"] as const) {
    if (settings[key]) data.set(key, "on");
  }
  data.set("footerDisplayMode", settings.footerDisplayMode);
  for (const group of ["home", "footer", "blogPost"] as const) {
    for (const field of placementFields) for (const locale of subscriptionLocales) data.set(`${group}.${field.id}.${locale}`, settings[group][field.id][locale]);
  }
  for (const field of messageFields) for (const locale of subscriptionLocales) data.set(`messages.${field.id}.${locale}`, settings.messages[field.id][locale]);
  return data;
}

function copyFieldUpdate(
  current: EmailSubscriptionSettings,
  group: EmailSubscriptionCopyGroup,
  field: string,
  locale: Locale,
  value: string
) {
  const copy = current[group] as SubscriptionPlacementCopy | SubscriptionFeedbackCopy;
  const copyFields = copy as unknown as Record<string, Record<Locale, string>>;
  return {
    ...current,
    [group]: {
      ...copy,
      [field]: { ...copyFields[field], [locale]: value }
    }
  } as EmailSubscriptionSettings;
}

function LocalizedEditor({
  group,
  settings,
  sourceLocale,
  aiDraftLocales,
  openLocales,
  onOpenChange,
  onChange
}: {
  group: EmailSubscriptionCopyGroup;
  settings: EmailSubscriptionSettings;
  sourceLocale: Locale;
  aiDraftLocales: Locale[];
  openLocales: Locale[];
  onOpenChange: (locale: Locale, open: boolean) => void;
  onChange: (field: string, locale: Locale, value: string) => void;
}) {
  const fields = group === "messages" ? messageFields : placementFields;
  const required = new Set(requiredEmailSubscriptionFields(group));
  const copy = settings[group] as SubscriptionPlacementCopy | SubscriptionFeedbackCopy;
  const copyFields = copy as unknown as Record<string, Record<Locale, string>>;

  return <div className="space-y-3">{locales.map((locale) => {
    const status = getEmailSubscriptionLocaleStatus(settings, group, locale.id);
    const statusLabel = locale.id === sourceLocale ? "源语言" : aiDraftLocales.includes(locale.id) ? "AI 草稿" : status.empty ? "未填写" : status.complete ? "已完成" : `缺少 ${status.missing} 项`;
    return <details key={locale.id} className="rounded-md border bg-background" open={openLocales.includes(locale.id)} onToggle={(event) => onOpenChange(locale.id, event.currentTarget.open)}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-medium"><span>{locale.label}</span><span className={`rounded-full px-2 py-1 text-xs ${statusLabel === "AI 草稿" ? "bg-blue-100 text-blue-800" : status.complete ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{statusLabel}</span></summary>
      <div className="grid gap-4 border-t p-4 sm:grid-cols-2" lang={locale.id} dir={locale.id === "ar" ? "rtl" : "ltr"}>{fields.map((field) => {
        const localized = copyFields[field.id];
        const multiline = field.id === "description" || field.id === "privacyText";
        const helper = field.id === "description" ? "可选；留空则不显示描述。" : field.id === "privacyText" ? "可选；留空则不显示辅助/隐私说明。" : "必填文案。";
        const common = { name: `${group}.${field.id}.${locale.id}`, value: localized[locale.id], required: required.has(field.id), lang: locale.id, dir: locale.id === "ar" ? "rtl" as const : "ltr" as const, onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(field.id, locale.id, event.target.value), className: "w-full rounded-md border bg-background px-3" };
        return <label key={field.id} className="space-y-1 text-sm"><span>{field.label}{required.has(field.id) ? " *" : ""}</span>{multiline ? <textarea {...common} rows={3} className={`${common.className} p-3`} /> : <input {...common} className={`${common.className} h-10`} />}<span className="block text-xs text-muted-foreground">{helper}</span></label>;
      })}</div>
    </details>;
  })}</div>;
}

function AiToolbar({
  group,
  settings,
  aiSettings,
  pending,
  sourceLocale,
  onSourceLocaleChange,
  onApply,
  onToast
}: {
  group: EmailSubscriptionCopyGroup;
  settings: EmailSubscriptionSettings;
  aiSettings: PublicAiLocalizationSettings;
  pending: boolean;
  sourceLocale: Locale;
  onSourceLocaleChange: (locale: Locale) => void;
  onApply: (draft: EmailSubscriptionLocalizationDraft, locales: Locale[], sourceLocale: Locale, mode: EmailSubscriptionApplyMode) => Locale[];
  onToast: (toast: NonNullable<ToastState>) => void;
}) {
  const [targetLocales, setTargetLocales] = useState<Locale[]>(subscriptionLocales.filter((locale) => locale !== sourceLocale));
  const [applyMode, setApplyMode] = useState<EmailSubscriptionApplyMode>("fill-empty");
  const [generating, startGenerating] = useTransition();
  const ready = aiSettings.deepseek.enabled && aiSettings.deepseek.hasApiKey;

  function changeSource(next: Locale) {
    onSourceLocaleChange(next);
    setTargetLocales(subscriptionLocales.filter((locale) => locale !== next));
  }

  function generate() {
    if (!targetLocales.length) {
      onToast({ id: Date.now(), type: "error", message: "请选择至少一种目标语言。" });
      return;
    }
    const source = readEmailSubscriptionLocaleValues(settings, group, sourceLocale);
    if (requiredEmailSubscriptionFields(group).some((field) => !source[field]?.trim())) {
      onToast({ id: Date.now(), type: "error", message: "源语言文案不完整，请先填写必要字段。" });
      return;
    }
    if (applyMode === "fill-empty" && !hasFillableEmailSubscriptionFields(settings, group, sourceLocale, targetLocales)) {
      onToast({ id: Date.now(), type: "error", message: "所选目标语言没有可填充的空白字段。" });
      return;
    }
    const data = new FormData();
    const requestId = crypto.randomUUID();
    data.set("clientRequestId", requestId);
    data.set("group", group);
    data.set("sourceLocale", sourceLocale);
    data.set("targetLocales", JSON.stringify(targetLocales));
    data.set("source", JSON.stringify(source));
    data.set("applyMode", applyMode);
    startGenerating(async () => {
      try {
        const result = await generateEmailSubscriptionLocalizationDraft(data);
        if (!result.ok) {
          onToast({ id: Date.now(), type: "error", message: `${result.error}（请求 ID：${result.requestId}）` });
          return;
        }
        const appliedLocales = onApply(result.draft, targetLocales, sourceLocale, applyMode);
        onToast({
          id: Date.now(),
          type: "success",
          message: appliedLocales.length
            ? "AI 多语言草稿已生成，请检查后保存。"
            : "AI 草稿已生成，但当前没有可应用的字段。"
        });
      } catch {
        onToast({ id: Date.now(), type: "error", message: `AI 请求未能正常完成，请稍后重试。（请求 ID：${requestId}）` });
      }
    });
  }

  return <section className="space-y-4 rounded-lg border border-blue-200 bg-blue-50/60 p-4">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold text-blue-950">AI 多语言草稿</h3><p className="mt-1 text-sm text-blue-900/70">仅处理当前文案区域，使用当前尚未保存的源语言草稿；生成后仍需点击“保存设置”。</p></div><span className="rounded-full bg-background px-2 py-1 text-xs text-muted-foreground">{aiSettings.deepseek.model}</span></div>
    {!ready ? <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">AI 内容生成尚未配置。<Link href="/admin/settings/ai-content" className="ml-1 font-medium underline">前往 AI 内容生成设置</Link></div> : null}
    <div className="grid gap-4 lg:grid-cols-3">
      <label className="space-y-2 text-sm"><span className="font-medium">源语言</span><select value={sourceLocale} onChange={(event) => changeSource(event.target.value as Locale)} className="h-10 w-full rounded-md border bg-background px-3">{locales.map((locale) => <option key={locale.id} value={locale.id}>{locale.label}</option>)}</select></label>
      <fieldset className="space-y-2 lg:col-span-2"><legend className="text-sm font-medium">目标语言</legend><div className="flex flex-wrap gap-2">{locales.filter((locale) => locale.id !== sourceLocale).map((locale) => <label key={locale.id} className="flex items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm"><input type="checkbox" checked={targetLocales.includes(locale.id)} onChange={(event) => setTargetLocales((current) => event.target.checked ? [...current, locale.id] : current.filter((item) => item !== locale.id))} />{locale.label}</label>)}</div></fieldset>
    </div>
    <fieldset className="flex flex-wrap gap-3"><legend className="mb-2 text-sm font-medium">应用方式</legend><label className="flex items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm"><input type="radio" checked={applyMode === "fill-empty"} onChange={() => setApplyMode("fill-empty")} />只填写空白字段</label><label className="flex items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm"><input type="radio" checked={applyMode === "overwrite"} onChange={() => setApplyMode("overwrite")} />覆盖所选目标语言</label></fieldset>
    <button type="button" disabled={!ready || pending || generating} onClick={generate} className="h-10 rounded-md bg-blue-700 px-4 font-medium text-white disabled:opacity-50">{generating ? "AI 生成中…" : "使用 AI 翻译当前区域"}</button>
  </section>;
}

export function EmailSubscriptionSettingsForm({ settings, aiSettings }: { settings: EmailSubscriptionSettings; aiSettings: PublicAiLocalizationSettings }) {
  const router = useRouter();
  const { setUnsavedChangesSource } = useAdminUnsavedChanges();
  const [pending, startTransition] = useTransition();
  const [operation, setOperation] = useState<"save" | "reset" | null>(null);
  const [settingsDraft, setSettingsDraft] = useState(settings);
  const settingsDraftRef = useRef(settingsDraft);
  settingsDraftRef.current = settingsDraft;
  const [activeTab, setActiveTab] = useState<Tab>("display");
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saved" | "error">("idle");
  const [toast, setToast] = useState<ToastState>(null);
  const [aiDraftLocalesByGroup, setAiDraftLocalesByGroup] = useState<Record<EmailSubscriptionCopyGroup, Locale[]>>({ home: [], footer: [], blogPost: [], messages: [] });
  const [sourceLocales, setSourceLocales] = useState<Record<EmailSubscriptionCopyGroup, Locale>>({ home: "zh", footer: "zh", blogPost: "zh", messages: "zh" });
  const [openLocales, setOpenLocales] = useState<Record<EmailSubscriptionCopyGroup, Locale[]>>({ home: ["zh"], footer: ["zh"], blogPost: ["zh"], messages: ["zh"] });
  const tabs: Array<{ id: Tab; label: string }> = [{ id: "display", label: "显示设置" }, { id: "home", label: "首页文案" }, { id: "footer", label: "Footer 文案" }, { id: "blogPost", label: "Blog 文案" }, { id: "messages", label: "提示文案" }];

  useEffect(() => () => setUnsavedChangesSource(unsavedSource, false), [setUnsavedChangesSource]);

  function markDirty(next: EmailSubscriptionSettings) {
    setSettingsDraft(next);
    setIsDirty(true);
    setSaveStatus("idle");
    setUnsavedChangesSource(unsavedSource, true);
  }

  function clearDirty(next: EmailSubscriptionSettings) {
    setSettingsDraft(next);
    setIsDirty(false);
    setSaveStatus("saved");
    setUnsavedChangesSource(unsavedSource, false);
    setAiDraftLocalesByGroup({ home: [], footer: [], blogPost: [], messages: [] });
  }

  function save() {
    setOperation("save");
    startTransition(async () => {
      try {
        const result = await saveEmailSubscriptionSettings(toFormData(settingsDraft));
        clearDirty(result.settings);
        setToast({ id: Date.now(), type: "success", message: "邮件订阅设置已保存。" });
        router.refresh();
      } catch {
        setSaveStatus("error");
        setToast({ id: Date.now(), type: "error", message: "邮件订阅设置保存失败，请稍后重试。" });
      } finally {
        setOperation(null);
      }
    });
  }

  function resetCopy() {
    setOperation("reset");
    startTransition(async () => {
      try {
        const result = await resetEmailSubscriptionCopy();
        clearDirty(result.settings);
        setToast({ id: Date.now(), type: "success", message: "推荐默认文案已恢复。" });
        router.refresh();
      } catch {
        setSaveStatus("error");
        setToast({ id: Date.now(), type: "error", message: "重置失败，请稍后重试。" });
      } finally {
        setOperation(null);
        setShowResetConfirm(false);
      }
    });
  }

  return <form className="space-y-5 rounded-xl border bg-card p-4 sm:p-5" onSubmit={(event) => { event.preventDefault(); save(); }}>
    {toast ? <AdminToast key={toast.id} type={toast.type} message={toast.message} /> : null}
    <div><h2 className="text-xl font-semibold">订阅设置</h2><p className="mt-1 text-sm text-muted-foreground">管理订阅展示和六语言文案。AI 结果只会应用到当前表单，保存后才写入数据库。</p></div>
    <div className="flex flex-wrap gap-2 border-b pb-4" role="tablist">{tabs.map((tab) => <button key={tab.id} type="button" role="tab" aria-selected={activeTab === tab.id} onClick={() => setActiveTab(tab.id)} className={`rounded-md px-3 py-2 text-sm font-medium transition ${activeTab === tab.id ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>{tab.label}</button>)}</div>

    {activeTab === "display" ? <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{([[
        "enabled", "启用邮件订阅"], ["showOnHome", "首页显示订阅框"], ["showOnFooter", "Footer 显示订阅框"], ["showOnBlogPost", "Blog 文章页显示订阅框"]] as Array<["enabled" | "showOnHome" | "showOnFooter" | "showOnBlogPost", string]>).map(([name, label]) => <label key={name} className="flex items-center gap-2 rounded-md border p-3 text-sm"><input type="checkbox" checked={settingsDraft[name]} onChange={(event) => markDirty({ ...settingsDraft, [name]: event.target.checked })} />{label}</label>)}</div>
      <label className="space-y-2 rounded-md border p-4 text-sm"><span className="flex items-center gap-2 font-medium"><input type="checkbox" checked={settingsDraft.requireDoubleOptIn} onChange={(event) => markDirty({ ...settingsDraft, requireDoubleOptIn: event.target.checked })} />需要邮件确认（确认邮件尚未接入）</span><span className="block leading-6 text-muted-foreground">开启后新订阅者会进入“待确认”状态，但当前版本尚未自动发送确认邮件。正式使用前请保持关闭。</span></label>
      {settingsDraft.requireDoubleOptIn ? <div className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">当前已开启邮件确认，但确认邮件发送尚未完整接入，新订阅者可能一直停留在“待确认”状态。</div> : null}
      <fieldset className="rounded-md border p-4"><legend className="px-2 font-medium">Footer 显示方式</legend><div className="mt-2 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{([['banner', 'Footer 顶部横幅', '位于 Footer 栏目上方，桌面端左右双栏展示。'], ['compact', 'Footer 第一列下方', '作为第一列中的轻量订阅表单。'], ['column', 'Footer 独立栏目', '作为 Footer 最后一列，订阅区比普通链接列稍宽。']] as const).map(([value, label, description]) => <label key={value} className="flex cursor-pointer gap-3 rounded-md border p-4"><input type="radio" checked={settingsDraft.footerDisplayMode === value} onChange={() => markDirty({ ...settingsDraft, footerDisplayMode: value })} /><span><strong className="block text-sm">{label}</strong><span className="mt-1 block text-xs text-muted-foreground">{description}</span></span></label>)}</div></fieldset>
    </div> : null}

    {activeTab !== "display" ? <div className="space-y-5">
      <AiToolbar group={activeTab} settings={settingsDraft} aiSettings={aiSettings} pending={pending} sourceLocale={sourceLocales[activeTab]} onSourceLocaleChange={(locale) => {
        setSourceLocales((current) => ({ ...current, [activeTab]: locale }));
        setOpenLocales((current) => ({ ...current, [activeTab]: Array.from(new Set([...current[activeTab], locale])) }));
      }} onToast={setToast} onApply={(draft, appliedLocales, sourceLocale, mode) => {
        const applied = applyEmailSubscriptionLocalizationDraft(settingsDraftRef.current, activeTab, sourceLocale, appliedLocales, draft, mode);
        if (!applied.appliedLocales.length) return [];
        settingsDraftRef.current = applied.settings;
        setSettingsDraft(applied.settings);
        setIsDirty(true);
        setSaveStatus("idle");
        setUnsavedChangesSource(unsavedSource, true);
        setSourceLocales((current) => ({ ...current, [activeTab]: sourceLocale }));
        setAiDraftLocalesByGroup((current) => ({ ...current, [activeTab]: applied.appliedLocales }));
        setOpenLocales((current) => ({ ...current, [activeTab]: Array.from(new Set(["zh" as Locale, sourceLocale, ...applied.appliedLocales])) }));
        return applied.appliedLocales;
      }} />
      <LocalizedEditor group={activeTab} settings={settingsDraft} sourceLocale={sourceLocales[activeTab]} aiDraftLocales={aiDraftLocalesByGroup[activeTab]} openLocales={openLocales[activeTab]} onOpenChange={(locale, open) => setOpenLocales((current) => ({ ...current, [activeTab]: open ? Array.from(new Set([...current[activeTab], locale])) : current[activeTab].filter((item) => item !== locale) }))} onChange={(field, locale, value) => markDirty(copyFieldUpdate(settingsDraft, activeTab, field, locale, value))} />
    </div> : null}

    <div className="flex flex-wrap items-center gap-3 border-t pt-5"><UnsavedStatusIndicator isDirty={isDirty} isSaving={pending && operation === "save"} saveStatus={saveStatus} /><button type="submit" disabled={pending} className="h-11 rounded-md bg-primary px-5 font-medium text-primary-foreground disabled:opacity-60">{pending && operation === "save" ? "保存中…" : "保存设置"}</button><button type="button" disabled={pending} onClick={() => setShowResetConfirm(true)} className="h-11 rounded-md border px-5 font-medium hover:bg-muted disabled:opacity-60">重置推荐文案</button></div>
    {showResetConfirm ? <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/45 p-4"><div role="dialog" aria-modal="true" aria-labelledby="reset-subscription-copy-title" className="w-full max-w-lg rounded-xl border bg-card p-6 shadow-xl"><h3 id="reset-subscription-copy-title" className="text-lg font-semibold">重置为推荐默认文案？</h3><p className="mt-3 text-sm leading-6 text-muted-foreground">只会重置首页、Footer、Blog 和提示文案，不影响订阅者、显示开关、Footer 布局或邮件确认设置。</p><div className="mt-6 flex flex-wrap justify-end gap-3"><button type="button" disabled={pending} onClick={() => setShowResetConfirm(false)} className="h-10 rounded-md border px-4 hover:bg-muted">取消</button><button type="button" disabled={pending} onClick={resetCopy} className="h-10 rounded-md bg-primary px-4 font-medium text-primary-foreground disabled:opacity-60">{pending && operation === "reset" ? "重置中…" : "确认重置"}</button></div></div></div> : null}
  </form>;
}
