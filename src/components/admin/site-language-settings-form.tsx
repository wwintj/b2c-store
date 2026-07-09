"use client";

import { useMemo, useState, useTransition } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import { builtInLocales, type BuiltInLocale } from "@/lib/site-languages";
import type { SiteLanguageSettings } from "@/lib/settings/site-language-settings";
import { updateSiteLanguageSettings } from "@/lib/settings/site-language-settings-actions";
import { useAdminUnsavedChanges } from "@/components/admin/unsaved-changes-provider";

const errorLabels: Record<string, string> = {
  no_enabled_locale: "至少需要启用一种语言。",
  invalid_default_locale: "默认语言无效。",
  default_locale_disabled: "默认语言必须是启用语言。"
};

export function SiteLanguageSettingsForm({ settings }: { settings: SiteLanguageSettings }) {
  const [enabledLocales, setEnabledLocales] = useState<BuiltInLocale[]>(settings.enabledLocales);
  const [defaultLocale, setDefaultLocale] = useState<BuiltInLocale>(settings.defaultLocale);
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const { setHasUnsavedChanges } = useAdminUnsavedChanges();
  const enabledOptions = useMemo(
    () => builtInLocales.filter((locale) => enabledLocales.includes(locale.code)),
    [enabledLocales]
  );

  function markDirty() {
    setStatus("idle");
    setHasUnsavedChanges(true);
  }

  function toggleLocale(locale: BuiltInLocale, checked: boolean) {
    markDirty();
    if (!checked && locale === defaultLocale) {
      setStatus("error");
      setMessage("默认语言必须保持启用；请先选择新的默认语言。");
      return;
    }
    setEnabledLocales((current) => {
      if (checked) return current.includes(locale) ? current : [...current, locale];
      if (current.length <= 1) {
        setStatus("error");
        setMessage("至少需要启用一种语言。");
        return current;
      }
      return current.filter((item) => item !== locale);
    });
  }

  return (
    <form
      className="space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(async () => {
          const result = await updateSiteLanguageSettings(data);
          setStatus(result.ok ? "saved" : "error");
          setMessage(result.ok ? "语言设置已保存。" : errorLabels[result.error ?? ""] ?? "保存失败，请稍后再试。");
          if (result.ok) setHasUnsavedChanges(false);
        });
      }}
    >
      <AdminToast type={status === "error" ? "error" : "success"} message={status === "idle" ? undefined : message} />
      <section className="space-y-4 rounded-md border bg-card p-5">
        <div>
          <h2 className="text-lg font-semibold">语言设置</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            选择前台需要显示的语言。禁用语言不会删除已填写的内容，未来可以重新启用。
          </p>
        </div>
        <label className="block max-w-sm space-y-2 text-sm">
          <span className="font-medium">默认语言</span>
          <select
            name="defaultLocale"
            value={defaultLocale}
            onChange={(event) => {
              markDirty();
              setDefaultLocale(event.target.value as BuiltInLocale);
            }}
            className="h-10 w-full rounded-md border bg-background px-3"
          >
            {enabledOptions.map((locale) => (
              <option key={locale.code} value={locale.code}>{locale.nativeLabel} / {locale.label} ({locale.code})</option>
            ))}
          </select>
        </label>
      </section>
      <section className="space-y-3 rounded-md border bg-card p-5">
        <h2 className="text-lg font-semibold">启用语言</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {builtInLocales.map((locale) => {
            const checked = enabledLocales.includes(locale.code);
            const isDefault = locale.code === defaultLocale;
            return (
              <label key={locale.code} className="flex items-start gap-3 rounded-md border bg-background p-4 text-sm">
                <input
                  type="checkbox"
                  name="enabledLocales"
                  value={locale.code}
                  checked={checked}
                  onChange={(event) => toggleLocale(locale.code, event.target.checked)}
                  className="mt-1"
                />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{locale.flag} {locale.nativeLabel} <span className="text-muted-foreground">/ {locale.label}</span></span>
                  <span className="mt-1 block text-xs text-muted-foreground">code: {locale.code} · direction: {locale.direction}{isDefault ? " · 默认语言" : ""}</span>
                </span>
              </label>
            );
          })}
        </div>
      </section>
      <Button type="submit" disabled={pending}>{pending ? "保存中..." : "保存语言设置"}</Button>
    </form>
  );
}
