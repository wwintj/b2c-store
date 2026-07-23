"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import {
  HomepageContentAiAssistant,
  type HomepageContentAiStatus
} from "@/components/admin/homepage-content-ai-assistant";
import { useAdminUnsavedChanges } from "@/components/admin/unsaved-changes-provider";
import { Button } from "@/components/ui/button";
import { routing, type Locale } from "@/i18n/routing";
import type { HomepageContentAiDraft } from "@/lib/ai/deepseek-homepage-content";
import {
  applyHomepageContentDraft,
  homepageContentFieldLabels,
  homepageContentFieldLimits,
  homepageContentGroups,
  type HomepageContentField,
  type HomepageContentLocale,
  type HomepageContentSettings,
  type HomepageSectionKey
} from "@/lib/homepage-content";
import { saveHomepageContentSettings } from "@/lib/settings/homepage-content-settings-actions";

const localeLabels: Record<Locale, string> = {
  zh: "中文",
  en: "English",
  es: "Español",
  fr: "Français",
  ru: "Русский",
  ar: "العربية"
};

const sectionOptions: Array<{
  key: HomepageSectionKey;
  label: string;
  description: string;
}> = [
  { key: "featuredProductsEnabled", label: "精选产品", description: "开启后，仅在存在置顶产品时显示。" },
  { key: "blogEnabled", label: "Blog", description: "开启后，仅在存在可展示文章时显示。" },
  { key: "servicesEnabled", label: "服务产品", description: "开启后，仅在存在服务型产品时显示。" },
  { key: "contactCtaEnabled", label: "底部联系 CTA", description: "控制首页底部联系行动区块。" }
];

function cloneSettings(settings: HomepageContentSettings) {
  return {
    sections: { ...settings.sections },
    locales: Object.fromEntries(
      routing.locales.map((locale) => [locale, { ...settings.locales[locale] }])
    ) as Record<Locale, HomepageContentLocale>
  };
}

function ContentField({
  locale,
  field,
  value,
  fallback,
  onChange
}: {
  locale: Locale;
  field: HomepageContentField;
  value: string;
  fallback: string;
  onChange: (value: string) => void;
}) {
  const isDescription = field.toLowerCase().includes("description");
  const maxLength = homepageContentFieldLimits[field];
  const controlClass = "w-full rounded-md border bg-background px-3 text-sm";
  return (
    <label className={`space-y-2 text-sm ${isDescription ? "md:col-span-2" : ""}`}>
      <span className="font-medium">{homepageContentFieldLabels[field]}</span>
      {isDescription ? (
        <textarea
          id={`homepage-${locale}-${field}`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          maxLength={maxLength}
          className={`${controlClass} min-h-28 py-2`}
        />
      ) : (
        <input
          id={`homepage-${locale}-${field}`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          maxLength={maxLength}
          className={`${controlClass} h-10`}
        />
      )}
      <span className="flex items-start justify-between gap-3 text-xs text-muted-foreground">
        <span className="min-w-0 break-words">
          {!value && fallback ? `当前回退显示：${fallback}` : "留空时按 English、旧版内容、静态翻译顺序回退。"}
        </span>
        <span className="shrink-0">{Array.from(value).length}/{maxLength}</span>
      </span>
    </label>
  );
}

export function HomepageContentForm({
  settings,
  fallbacks,
  aiStatus,
  storefrontHref
}: {
  settings: HomepageContentSettings;
  fallbacks: Record<Locale, HomepageContentLocale>;
  aiStatus: HomepageContentAiStatus;
  storefrontHref: string;
}) {
  const dirtySource = "homepage-content-settings";
  const { setUnsavedChangesSource } = useAdminUnsavedChanges();
  const initial = cloneSettings(settings);
  const [sections, setSections] = useState(initial.sections);
  const [values, setValues] = useState(initial.locales);
  const [activeLocale, setActiveLocale] = useState<Locale>("zh");
  const [aiDraftApplied, setAiDraftApplied] = useState(false);
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{
    id: number;
    type: "success" | "error";
    message: string;
  } | null>(null);

  useEffect(() => () => setUnsavedChangesSource(dirtySource, false), [setUnsavedChangesSource]);

  function markDirty() {
    setUnsavedChangesSource(dirtySource, true);
  }

  function updateField(locale: Locale, field: HomepageContentField, value: string) {
    setValues((current) => ({
      ...current,
      [locale]: { ...current[locale], [field]: value }
    }));
    markDirty();
  }

  function updateSection(key: HomepageSectionKey, enabled: boolean) {
    setSections((current) => ({ ...current, [key]: enabled }));
    markDirty();
  }

  function applyAiDraft(draft: HomepageContentAiDraft, selectedFields: ReadonlySet<string>) {
    setValues((current) => applyHomepageContentDraft(current, draft, selectedFields));
    setAiDraftApplied(true);
    markDirty();
  }

  function save() {
    if (pending) return;
    const formData = new FormData();
    formData.set("settings", JSON.stringify({ sections, locales: values }));
    setFeedback(null);
    startTransition(async () => {
      try {
        const result = await saveHomepageContentSettings(formData);
        if (!result.ok) {
          if (result.locale) setActiveLocale(result.locale);
          if (result.locale && result.field) {
            window.setTimeout(() => document.getElementById(`homepage-${result.locale}-${result.field}`)?.focus(), 0);
          }
          setFeedback({ id: Date.now(), type: "error", message: result.message });
          return;
        }
        setAiDraftApplied(false);
        setUnsavedChangesSource(dirtySource, false);
        setFeedback({ id: Date.now(), type: "success", message: result.message });
      } catch {
        setFeedback({ id: Date.now(), type: "error", message: "首页内容保存失败，请稍后重试。" });
      }
    });
  }

  return (
    <div className="space-y-6">
      {feedback ? <AdminToast key={feedback.id} type={feedback.type} message={feedback.message} /> : null}

      <section className="rounded-xl border bg-card p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h2 className="text-xl font-semibold">首页内容管理</h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
              管理首页各区块的六语言文案和显示状态。首页 Title、Meta Description、Open Graph 和其他搜索设置请前往“SEO 管理 → 站点 SEO 设置”。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline"><Link href="/admin/seo/settings#homepage-seo">前往首页 SEO</Link></Button>
            <Button asChild variant="outline"><Link href={storefrontHref} target="_blank">查看前台首页</Link></Button>
          </div>
        </div>
      </section>

      <section className="space-y-4 rounded-xl border bg-card p-5">
        <div>
          <h2 className="text-lg font-semibold">首页区块显示设置</h2>
          <p className="mt-1 text-sm text-muted-foreground">Hero 始终显示，以保留首页主要标题。关闭其他区块不会删除文案或业务数据。</p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {sectionOptions.map((option) => (
            <label key={option.key} className="flex cursor-pointer items-start justify-between gap-4 rounded-lg border bg-muted/20 p-4">
              <span>
                <span className="block text-sm font-medium">{option.label}</span>
                <span className="mt-1 block text-xs leading-5 text-muted-foreground">{option.description}</span>
              </span>
              <input
                type="checkbox"
                checked={sections[option.key]}
                onChange={(event) => updateSection(option.key, event.target.checked)}
                className="mt-1 h-5 w-5 shrink-0"
              />
            </label>
          ))}
        </div>
      </section>

      <HomepageContentAiAssistant
        aiStatus={aiStatus}
        values={values}
        activeLocale={activeLocale}
        onApply={applyAiDraft}
      />

      {aiDraftApplied ? (
        <div className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100" role="status">
          <p className="font-medium">AI 草稿尚未保存</p>
          <p className="mt-1">草稿只应用到了当前表单。请检查六语言内容并点击“保存首页内容”。</p>
        </div>
      ) : null}

      <section className="space-y-5 rounded-xl border bg-card p-5">
        <div>
          <h2 className="text-lg font-semibold">六语言首页文案</h2>
          <p className="mt-1 text-sm text-muted-foreground">输入框仅显示本语言真实保存值；回退文案只作为提示，不会自动复制保存。</p>
        </div>
        <div className="flex flex-wrap gap-2 border-b pb-4" role="tablist" aria-label="首页内容语言">
          {routing.locales.map((locale) => (
            <button
              key={locale}
              type="button"
              role="tab"
              aria-selected={activeLocale === locale}
              onClick={() => setActiveLocale(locale)}
              className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                activeLocale === locale
                  ? "bg-primary text-primary-foreground"
                  : "border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {localeLabels[locale]}
            </button>
          ))}
        </div>
        <div role="tabpanel" className="space-y-5" dir={activeLocale === "ar" ? "rtl" : "ltr"}>
          {homepageContentGroups.map((group) => (
            <section key={group.id} className="space-y-4 rounded-lg border bg-muted/10 p-4">
              <div>
                <h3 className="font-semibold">{group.label}</h3>
                {group.id === "blog" ? (
                  <p className="mt-1 text-xs text-muted-foreground">有精选文章时显示精选标题，否则显示最新文章标题。</p>
                ) : null}
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {group.fields.map((field) => (
                  <ContentField
                    key={field}
                    locale={activeLocale}
                    field={field}
                    value={values[activeLocale][field]}
                    fallback={fallbacks[activeLocale][field]}
                    onChange={(value) => updateField(activeLocale, field, value)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      </section>

      <section className="rounded-xl border bg-card p-5">
        <h2 className="text-lg font-semibold">邮件订阅</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          首页邮件订阅的显示开关和六语言文案继续由邮件订阅模块统一管理，避免两个入口控制同一功能。
        </p>
        <Button asChild variant="outline" className="mt-4">
          <Link href="/admin/marketing/email-subscription">前往邮件订阅设置</Link>
        </Button>
      </section>

      <div className="sticky bottom-3 z-20 flex items-center justify-between gap-4 rounded-xl border bg-background p-4 shadow-lg">
        <p className="text-sm text-muted-foreground">{aiDraftApplied ? "AI 草稿尚未保存" : "保存后前台六语言首页将更新。"}</p>
        <Button type="button" disabled={pending} onClick={save}>
          {pending ? "保存中..." : "保存首页内容"}
        </Button>
      </div>
    </div>
  );
}
