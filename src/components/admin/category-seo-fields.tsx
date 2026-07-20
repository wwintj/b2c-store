"use client";

import { useState, useTransition } from "react";
import { routing, type Locale } from "@/i18n/routing";
import {
  categorySeoDescriptionMaxLength,
  categorySeoFocusKeywordMaxLength,
  categorySeoTitleMaxLength,
  type CategorySeoEntry
} from "@/lib/category-seo";
import { generateCategorySeoDraft } from "@/lib/admin/category-seo-ai-actions";
import {
  getCategorySeoCompletion,
  isCategorySeoLocaleComplete,
  normalizeCategoryEnabledLocales,
  orderCategoryLocales,
  resolveInitialSeoLocale,
  applyCategorySeoDraft,
  categoryEditorPanelClass
} from "@/lib/admin/category-editor-state";
import { Button } from "@/components/ui/button";
import { CategoryEditorTabs } from "@/components/admin/category-editor-tabs";
import {
  categoryLocaleLabels,
  type CategoryFormValues,
  type CategorySeoFormValue
} from "@/components/admin/category-ai-localization-panel";

function categoryLocaleValue(values: CategoryFormValues, locale: Locale) {
  if (locale === "en") return { name: values.name, description: values.description };
  const translation = values.translations[locale as keyof typeof values.translations];
  return { name: translation?.name ?? "", description: translation?.description ?? "" };
}

function updateSeoValue(values: CategoryFormValues, locale: Locale, field: keyof CategorySeoFormValue, value: string): CategoryFormValues {
  return {
    ...values,
    seo: { ...values.seo, [locale]: { ...values.seo[locale], [field]: value } }
  };
}

export function CategorySeoFields({
  values,
  onChange,
  submitFormId,
  submitButtonLabel,
  defaultLocale = routing.defaultLocale,
  enabledLocales = routing.locales,
  aiDefaultOpen = true
}: {
  values: CategoryFormValues;
  onChange: (updater: (current: CategoryFormValues) => CategoryFormValues) => void;
  submitFormId?: string;
  submitButtonLabel?: string;
  defaultLocale?: Locale;
  enabledLocales?: readonly Locale[];
  aiDefaultOpen?: boolean;
}) {
  const orderedLocales = orderCategoryLocales(defaultLocale, enabledLocales);
  const activeLocales = normalizeCategoryEnabledLocales(enabledLocales);
  const [activeLocale, setActiveLocale] = useState<Locale>(() => resolveInitialSeoLocale(values, defaultLocale, enabledLocales));
  const [aiOpen, setAiOpen] = useState(aiDefaultOpen);
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);
  const [draft, setDraft] = useState<Partial<Record<Locale, CategorySeoEntry>> | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [hasAppliedDraft, setHasAppliedDraft] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const completion = getCategorySeoCompletion(values, activeLocales);

  function generate() {
    setMessage(null);
    setDraft(null);
    setWarnings([]);
    setHasAppliedDraft(false);
    const formData = new FormData();
    formData.set("slug", values.slug);
    for (const locale of routing.locales) {
      const value = categoryLocaleValue(values, locale);
      formData.set(`category_${locale}_name`, value.name);
      formData.set(`category_${locale}_description`, value.description);
    }
    startTransition(async () => {
      const result = await generateCategorySeoDraft(formData);
      if (!result.ok || !result.draft) {
        setMessage({ type: "error", text: result.error || "AI 生成失败，请稍后再试。" });
        return;
      }
      setDraft(result.draft.locales);
      setWarnings(result.draft.warnings ?? []);
      setMessage({ type: "success", text: "AI 分类 SEO 草稿已生成，默认只填空字段。" });
    });
  }

  function applyDraft(overwriteExisting: boolean) {
    if (!draft) return;
    onChange((current) => applyCategorySeoDraft(current, draft, overwriteExisting));
    setConfirmOverwrite(false);
    setHasAppliedDraft(true);
    setMessage({ type: "success", text: "AI SEO 已填入当前表单，请保存分类后写入数据库。" });
  }

  const messageClass = message?.type === "error"
    ? "border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200"
    : message?.type === "success"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
      : "border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-200";

  const localeTabs = orderedLocales.map((locale) => ({
    id: locale,
    label: categoryLocaleLabels[locale],
    status: isCategorySeoLocaleComplete(values, locale) ? "complete" as const : "incomplete" as const,
    disabledLabel: activeLocales.includes(locale) ? undefined : "未启用"
  }));

  return (
    <div className="space-y-5">
      <div className={`rounded-md border px-4 py-3 ${completion.completed === completion.total ? "border-emerald-200 bg-emerald-50/70 dark:border-emerald-900 dark:bg-emerald-950/40" : "border-amber-200 bg-amber-50/70 dark:border-amber-900 dark:bg-amber-950/40"}`}>
        <p className="text-sm font-semibold">SEO 完成度：{completion.completed}/{completion.total}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {completion.missingLocales.length ? `待完善：${completion.missingLocales.map((locale) => categoryLocaleLabels[locale]).join("、")}` : "所有启用语言 SEO 均已填写"}
        </p>
      </div>

      <details className="rounded-lg border bg-muted/20" open={aiOpen} onToggle={(event) => setAiOpen(event.currentTarget.open)}>
        <summary className="cursor-pointer list-none p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h3 className="text-sm font-semibold">AI 生成多语言 SEO</h3><p className="mt-1 text-xs text-muted-foreground">根据分类名称和描述补全 SEO 字段，默认不覆盖已有内容。</p></div>
            <span className="rounded-md border bg-background px-2.5 py-1 text-xs text-muted-foreground">展开使用</span>
          </div>
        </summary>
        <div className="space-y-4 border-t p-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" onClick={generate} disabled={pending}>{pending ? "生成中..." : "AI 生成分类 SEO"}</Button>
            <span className="text-xs text-muted-foreground">AI 只填表，不会自动保存。</span>
          </div>
          {message ? (
            <div className={`rounded-md border px-3 py-2 text-sm ${messageClass}`} role={message.type === "error" ? "alert" : "status"}>
              <div className="flex flex-wrap items-center justify-between gap-3"><span>{message.text}</span>{hasAppliedDraft && submitFormId ? <Button type="submit" form={submitFormId} size="sm">{submitButtonLabel ?? "保存分类"}</Button> : null}</div>
            </div>
          ) : null}
          {warnings.length ? <ul className="list-disc space-y-1 pl-5 text-xs text-amber-700">{warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul> : null}
          {draft ? (
            <div className="space-y-3">
              <div className="grid gap-3 md:grid-cols-2">
                {orderedLocales.map((locale) => (
                  <article key={locale} className="min-w-0 rounded-md border bg-background p-3" dir={locale === "ar" ? "rtl" : "ltr"}>
                    <h4 className="font-semibold">{categoryLocaleLabels[locale]}</h4>
                    <p className="mt-3 text-xs font-medium text-muted-foreground">SEO Title</p><p className="mt-1 break-words text-sm">{draft[locale]?.title || "暂无内容"}</p>
                    <p className="mt-3 text-xs font-medium text-muted-foreground">Focus Keyword</p><p className="mt-1 break-words text-sm">{draft[locale]?.focusKeyword || "暂无内容"}</p>
                    <p className="mt-3 text-xs font-medium text-muted-foreground">Meta Description</p><p className="mt-1 break-words text-sm leading-6 text-muted-foreground">{draft[locale]?.description || "暂无内容"}</p>
                  </article>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" onClick={() => applyDraft(false)}>应用到空白 SEO 字段</Button>
                <Button type="button" variant="outline" className="border-amber-400 text-amber-700 hover:bg-amber-50 dark:text-amber-300" onClick={() => setConfirmOverwrite(true)}>覆盖已有 SEO 并应用</Button>
              </div>
            </div>
          ) : null}
        </div>
      </details>

      <CategoryEditorTabs ariaLabel="分类 SEO 语言" idPrefix="category-seo-locale" tabs={localeTabs} activeTab={activeLocale} onChange={setActiveLocale} compact />
      <div>
        {orderedLocales.map((locale) => {
          const seo = values.seo[locale];
          const active = locale === activeLocale;
          return (
            <fieldset
              key={locale}
              id={`category-seo-locale-panel-${locale}`}
              role="tabpanel"
              aria-labelledby={`category-seo-locale-tab-${locale}`}
              aria-hidden={!active}
              className={categoryEditorPanelClass(active, "grid gap-4 rounded-md border bg-background p-4")}
            >
              <legend className="text-base font-semibold">正在编辑：{categoryLocaleLabels[locale]} SEO</legend>
              <label className="space-y-1 text-sm"><span className="font-medium">SEO Title</span><input name={`seo_${locale}_title`} value={seo.title} maxLength={categorySeoTitleMaxLength} onChange={(event) => onChange((current) => updateSeoValue(current, locale, "title", event.target.value))} className="h-10 w-full rounded-md border bg-background px-3" /><span className="block text-xs text-muted-foreground">{seo.title.length}/{categorySeoTitleMaxLength}</span></label>
              <label className="space-y-1 text-sm"><span className="font-medium">Focus Keyword</span><input name={`seo_${locale}_focusKeyword`} value={seo.focusKeyword} maxLength={categorySeoFocusKeywordMaxLength} onChange={(event) => onChange((current) => updateSeoValue(current, locale, "focusKeyword", event.target.value))} className="h-10 w-full rounded-md border bg-background px-3" /><span className="block text-xs text-muted-foreground">{seo.focusKeyword.length}/{categorySeoFocusKeywordMaxLength}</span></label>
              <label className="space-y-1 text-sm"><span className="font-medium">Meta Description</span><textarea name={`seo_${locale}_description`} value={seo.description} maxLength={categorySeoDescriptionMaxLength} onChange={(event) => onChange((current) => updateSeoValue(current, locale, "description", event.target.value))} className="min-h-24 w-full rounded-md border bg-background px-3 py-2" /><span className="block text-xs text-muted-foreground">{seo.description.length}/{categorySeoDescriptionMaxLength}</span></label>
            </fieldset>
          );
        })}
      </div>

      {confirmOverwrite ? (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4" role="alertdialog" aria-modal="true" aria-labelledby="category-seo-overwrite-title">
          <div className="w-full max-w-md rounded-xl border bg-background p-5 shadow-2xl">
            <h3 id="category-seo-overwrite-title" className="text-lg font-semibold">覆盖已有 SEO 内容？</h3>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">这会覆盖当前表单中已有的 SEO Title、Focus Keyword 和 Meta Description。尚未保存的内容可能被替换。</p>
            <div className="mt-5 flex justify-end gap-3"><Button type="button" variant="outline" onClick={() => setConfirmOverwrite(false)}>取消</Button><Button type="button" className="bg-amber-600 hover:bg-amber-700" onClick={() => applyDraft(true)}>确认覆盖并应用</Button></div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
