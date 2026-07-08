"use client";

import { useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { useAdminUnsavedChanges } from "@/components/admin/unsaved-changes-provider";
import { UnsavedStatusIndicator } from "@/components/admin/unsaved-status-indicator";
import { routing, type Locale } from "@/i18n/routing";
import { saveLegalPagesSettings } from "@/lib/settings/legal-pages-settings-actions";
import type { LegalPageSettingsEntry, LegalPagesSettings } from "@/lib/settings/legal-pages-settings";

type Status = "idle" | "success" | "error";

const localeLabels: Record<Locale, string> = {
  zh: "ZH",
  en: "EN",
  es: "ES",
  fr: "FR",
  ru: "RU",
  ar: "AR"
};

const inputClass = "h-10 w-full rounded-md border bg-background px-3";
const textareaClass = "min-h-72 w-full rounded-md border bg-background px-3 py-2 font-mono text-sm leading-6";

function messageForError(error?: string, locale?: string) {
  if (error === "privacy_title_required") return `Privacy Policy ${locale?.toUpperCase() || ""} 标题不能为空。`;
  if (error === "cookie_title_required") return `Cookie Policy ${locale?.toUpperCase() || ""} 标题不能为空。`;
  return "Legal Pages 保存失败，请稍后再试。";
}

function ToggleField({
  name,
  title,
  description,
  defaultChecked
}: {
  name: string;
  title: string;
  description: string;
  defaultChecked: boolean;
}) {
  return (
    <label className="flex items-start gap-3 rounded-md border bg-muted/30 p-4 text-sm">
      <input type="checkbox" name={name} value="true" defaultChecked={defaultChecked} className="mt-1 h-4 w-4" />
      <span>
        <span className="block font-medium">{title}</span>
        <span className="mt-1 block text-muted-foreground">{description}</span>
      </span>
    </label>
  );
}

function PolicyEditor({
  id,
  title,
  description,
  entry,
  activeLocale,
  onChange
}: {
  id: "privacyPolicy" | "cookiePolicy";
  title: string;
  description: string;
  entry: LegalPageSettingsEntry;
  activeLocale: Locale;
  onChange: (field: "titles" | "content", locale: Locale, value: string) => void;
}) {
  const contentValue = entry.content[activeLocale] || "";

  return (
    <section className="space-y-4 rounded-xl border bg-card p-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <h2 className="text-xl font-semibold">{title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          <p className="mt-1 text-xs text-muted-foreground">Last updated: {entry.updatedAt.slice(0, 10)}</p>
        </div>
        <ToggleField
          name={`${id}_enabled`}
          title={id === "privacyPolicy" ? "Show Privacy Policy page" : "Show Cookie Policy page"}
          description="关闭后前台对应页面返回 404，Footer 对应链接隐藏。"
          defaultChecked={entry.enabled}
        />
      </div>

      <div className="grid gap-4">
        <label className="block space-y-2 text-sm">
          <span className="font-medium">Title ({localeLabels[activeLocale]})</span>
          <input name={`${id}_title_${activeLocale}`} required value={entry.titles[activeLocale]} onChange={(event) => onChange("titles", activeLocale, event.target.value)} className={inputClass} />
        </label>
        <label className="block space-y-2 text-sm">
          <span className="font-medium">Markdown content ({localeLabels[activeLocale]})</span>
          <textarea name={`${id}_content_${activeLocale}`} value={contentValue} onChange={(event) => onChange("content", activeLocale, event.target.value)} className={textareaClass} />
          {!contentValue.trim() ? (
            <span className="block text-xs text-amber-700">当前语言正文为空，前台会 fallback 到 English 或默认模板。</span>
          ) : null}
        </label>
      </div>

      {routing.locales.filter((locale) => locale !== activeLocale).map((locale) => (
        <div key={`${id}-${locale}`} className="hidden">
          <input type="hidden" name={`${id}_title_${locale}`} value={entry.titles[locale]} />
          <textarea name={`${id}_content_${locale}`} value={entry.content[locale]} readOnly />
        </div>
      ))}
    </section>
  );
}

export function LegalPagesSettingsForm({ settings }: { settings: LegalPagesSettings }) {
  const [activeLocale, setActiveLocale] = useState<Locale>("en");
  const [formSettings, setFormSettings] = useState(settings);
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const { hasUnsavedChanges, setHasUnsavedChanges } = useAdminUnsavedChanges();
  const updateEntry = (id: "privacyPolicy" | "cookiePolicy", field: "titles" | "content", locale: Locale, value: string) => {
    setHasUnsavedChanges(true);
    setFormSettings((current) => ({
      ...current,
      [id]: {
        ...current[id],
        [field]: {
          ...current[id][field],
          [locale]: value
        }
      }
    }));
  };

  return (
    <div className="space-y-6">
      <AdminToast
        type={status === "error" ? "error" : "success"}
        message={
          status === "success"
            ? "Legal Pages 已保存。"
            : status === "error"
              ? message || "Legal Pages 保存失败，请稍后再试。"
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
            const result = await saveLegalPagesSettings(formData);
            if (!result.ok) {
              setMessage(messageForError(result.error, result.locale));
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
            <h2 className="text-xl font-semibold">General</h2>
            <p className="mt-1 text-sm text-muted-foreground">Legal Pages 用于承接 Cookie Consent、Footer 和基础合规政策链接。</p>
          </div>
          <ToggleField
            name="enabled"
            title="Enable Legal Pages"
            description="关闭后 Privacy Policy / Cookie Policy 前台页面和 Footer 链接都会隐藏。"
            defaultChecked={formSettings.enabled}
          />
        </section>

        <div className="flex flex-wrap gap-2">
          {routing.locales.map((locale) => (
            <button
              key={locale}
              type="button"
              onClick={() => setActiveLocale(locale)}
              className={`rounded-md border px-3 py-2 text-sm font-medium ${activeLocale === locale ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}
            >
              {localeLabels[locale]}
            </button>
          ))}
        </div>

        <PolicyEditor
          id="privacyPolicy"
          title="Privacy Policy"
          description="编辑隐私政策标题与 Markdown 正文。"
          entry={formSettings.privacyPolicy}
          activeLocale={activeLocale}
          onChange={(field, locale, value) => updateEntry("privacyPolicy", field, locale, value)}
        />

        <PolicyEditor
          id="cookiePolicy"
          title="Cookie Policy"
          description="编辑 Cookie 政策标题与 Markdown 正文。"
          entry={formSettings.cookiePolicy}
          activeLocale={activeLocale}
          onChange={(field, locale, value) => updateEntry("cookiePolicy", field, locale, value)}
        />

        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-10 items-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? "保存中..." : "Save Legal Pages"}
        </button>
        <UnsavedStatusIndicator isDirty={hasUnsavedChanges} isSaving={pending} saveStatus={status === "success" ? "saved" : status === "error" ? "error" : "idle"} />
      </form>
    </div>
  );
}
