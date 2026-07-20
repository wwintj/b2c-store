"use client";

import { useEffect, useState, useTransition } from "react";
import { routing, type Locale } from "@/i18n/routing";
import { generateCategoryLocalizationDraft } from "@/lib/admin/category-ai-localization-actions";
import type { CategoryLocalizationDraft } from "@/lib/ai/deepseek-category-localization";
import {
  normalizeCategoryEnabledLocales,
  type CategoryAiApplyOptions
} from "@/lib/admin/category-editor-state";
import { Button } from "@/components/ui/button";

export const categoryTranslationLocales = ["zh", "es", "fr", "ru", "ar"] as const;
export type CategoryTranslationLocale = (typeof categoryTranslationLocales)[number];

export const categoryLocaleLabels: Record<Locale, string> = {
  zh: "中文",
  en: "English",
  es: "Español",
  fr: "Français",
  ru: "Русский",
  ar: "العربية"
};

export type CategoryTranslationValue = { name: string; slug: string; description: string };
export type CategorySeoFormValue = { title: string; focusKeyword: string; description: string };
export type CategoryFormValues = {
  name: string;
  slug: string;
  description: string;
  translations: Record<CategoryTranslationLocale, CategoryTranslationValue>;
  seo: Record<Locale, CategorySeoFormValue>;
};

function localeValue(values: CategoryFormValues, locale: Locale) {
  if (locale === "en") return { name: values.name, slug: values.slug, description: values.description };
  return values.translations[locale as CategoryTranslationLocale] ?? { name: "", slug: "", description: "" };
}

export function pickDefaultCategorySourceLocale(values: CategoryFormValues): Locale {
  if (values.translations.zh.name.trim()) return "zh";
  if (values.name.trim()) return "en";
  return routing.locales.find((locale) => localeValue(values, locale).name.trim()) ?? "zh";
}

export function emptyCategoryFormValues(): CategoryFormValues {
  return {
    name: "",
    slug: "",
    description: "",
    translations: Object.fromEntries(
      categoryTranslationLocales.map((locale) => [locale, { name: "", slug: "", description: "" }])
    ) as Record<CategoryTranslationLocale, CategoryTranslationValue>,
    seo: Object.fromEntries(
      routing.locales.map((locale) => [locale, { title: "", focusKeyword: "", description: "" }])
    ) as Record<Locale, CategorySeoFormValue>
  };
}

export function CategoryAiLocalizationPanel({
  mode,
  values,
  defaultSourceLocale,
  onApply,
  submitFormId,
  submitButtonLabel,
  defaultOpen,
  compact = false,
  enabledLocales,
  embedded = false,
  className = ""
}: {
  mode: "create" | "edit";
  values: CategoryFormValues;
  defaultSourceLocale?: Locale;
  onApply: (draft: CategoryLocalizationDraft, options: CategoryAiApplyOptions) => void;
  submitFormId?: string;
  submitButtonLabel?: string;
  defaultOpen?: boolean;
  compact?: boolean;
  enabledLocales?: readonly Locale[];
  embedded?: boolean;
  className?: string;
}) {
  const [sourceLocale, setSourceLocale] = useState<Locale>(defaultSourceLocale ?? "zh");
  const [manualSourceName, setManualSourceName] = useState("");
  const [manualSourceDescription, setManualSourceDescription] = useState("");
  const [generateSlug, setGenerateSlug] = useState(true);
  const [overwriteSlug, setOverwriteSlug] = useState(false);
  const [open, setOpen] = useState(defaultOpen ?? mode === "create");
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);
  const [draft, setDraft] = useState<CategoryLocalizationDraft | null>(null);
  const [hasAppliedDraft, setHasAppliedDraft] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const source = mode === "create" ? { name: manualSourceName, description: manualSourceDescription } : localeValue(values, sourceLocale);
  const activeLocales = normalizeCategoryEnabledLocales(enabledLocales);
  const missingCount = activeLocales.filter((locale) => {
    const value = localeValue(values, locale);
    return !value.name.trim() || !value.slug.trim();
  }).length;

  useEffect(() => {
    if (defaultSourceLocale) setSourceLocale(defaultSourceLocale);
  }, [defaultSourceLocale]);

  function generate() {
    setMessage(null);
    setDraft(null);
    setHasAppliedDraft(false);
    if (!source.name.trim()) {
      setMessage({ type: "error", text: mode === "create" ? "请先填写源分类名称。" : "当前源语言名称为空，请先填写后再生成。" });
      return;
    }

    const formData = new FormData();
    formData.set("sourceLocale", sourceLocale);
    formData.set("sourceName", source.name);
    formData.set("sourceDescription", source.description);
    formData.set("generateSlug", generateSlug ? "true" : "false");
    startTransition(async () => {
      const result = await generateCategoryLocalizationDraft(formData);
      if (!result.ok || !result.draft) {
        setMessage({ type: "error", text: result.error || "AI 生成失败，请稍后再试。" });
        return;
      }
      setDraft(result.draft);
      setMessage({
        type: "success",
        text: mode === "create" ? "AI 多语言分类草稿已生成，请预览后再应用到新增表单。" : "AI 多语言补全草稿已生成，默认不会覆盖已有字段。"
      });
    });
  }

  function applyDraft(overwriteExisting: boolean) {
    if (!draft) return;
    onApply(draft, { overwriteExisting, overwriteSlug });
    setConfirmOverwrite(false);
    setHasAppliedDraft(true);
    setMessage({ type: "success", text: "AI 内容已应用到当前表单，请检查后保存。" });
  }

  const messageClass = message?.type === "error"
    ? "border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200"
    : message?.type === "success"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
      : "border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-200";

  const controlContent = (
      <div className="space-y-4">
        {embedded ? (
          <div className="min-h-12">
            <h3 className="text-sm font-semibold">AI 多语言内容</h3>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">根据已有语言补全六语言名称、Slug 和描述，默认不会覆盖已有字段。</p>
          </div>
        ) : null}
        <div className="grid gap-3 md:grid-cols-[180px_1fr]">
          <label className="space-y-2 text-sm">
            <span className="font-medium">源语言</span>
            <select value={sourceLocale} onChange={(event) => setSourceLocale(event.target.value as Locale)} className="h-10 w-full rounded-md border bg-background px-3">
              {routing.locales.map((locale) => <option key={locale} value={locale}>{categoryLocaleLabels[locale]}</option>)}
            </select>
          </label>
          {mode === "create" ? (
            <label className="space-y-2 text-sm">
              <span className="font-medium">源分类名称</span>
              <input data-category-ai-source-name value={manualSourceName} onChange={(event) => setManualSourceName(event.target.value)} placeholder="例如：工业遥控器" className="h-10 w-full rounded-md border bg-background px-3" />
            </label>
          ) : (
            <div className="space-y-2 text-sm">
              <span className="font-medium">当前源内容</span>
              <div className="rounded-md border bg-background px-3 py-2">
                <p className="font-medium">{source.name || "该语言名称为空"}</p>
                <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{source.description || "该语言暂无描述"}</p>
              </div>
            </div>
          )}
        </div>
        {mode === "create" ? (
          <label className="block space-y-2 text-sm">
            <span className="font-medium">源分类描述（可选）</span>
            <textarea value={manualSourceDescription} onChange={(event) => setManualSourceDescription(event.target.value)} placeholder="可填写分类用途、产品范围或目标客户。" className="min-h-20 w-full rounded-md border bg-background px-3 py-2" />
          </label>
        ) : null}

        <div className="rounded-md border bg-muted/20 p-3">
          <p className="text-xs font-semibold">生成选项</p>
          <div className="mt-3 grid gap-3 text-xs text-muted-foreground sm:grid-cols-2">
            <label className="flex items-center gap-2"><input type="checkbox" checked={generateSlug} onChange={(event) => setGenerateSlug(event.target.checked)} />生成各语言 Slug</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={overwriteSlug} onChange={(event) => setOverwriteSlug(event.target.checked)} />应用时允许覆盖已有 Slug</label>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" onClick={generate} disabled={pending}>{pending ? "生成中..." : "生成多语言草稿"}</Button>
          <span className="text-xs text-muted-foreground">AI 只填表，不会自动保存。</span>
        </div>

        {message ? (
          <div className={`rounded-md border px-3 py-2 text-sm ${messageClass}`} role={message.type === "error" ? "alert" : "status"}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>{message.text}</span>
              {hasAppliedDraft && submitFormId ? <Button type="submit" form={submitFormId} size="sm">{submitButtonLabel ?? "保存分类"}</Button> : null}
            </div>
          </div>
        ) : null}

      </div>
  );

  const draftContent = draft ? (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold">多语言内容草稿</h3>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">检查 AI 生成的名称、Slug 和描述，再选择应用方式。</p>
      </div>
      <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
        {draft.translations.map((item) => (
          <article key={item.locale} className="min-w-0 rounded-md border bg-background p-3" dir={item.locale === "ar" ? "rtl" : "ltr"}>
            <h4 className="font-semibold">{categoryLocaleLabels[item.locale]}</h4>
            <p className="mt-3 text-xs font-medium text-muted-foreground">名称</p>
            <p className="mt-1 break-words text-sm font-medium">{item.name || "暂无名称"}</p>
            <p className="mt-3 text-xs font-medium text-muted-foreground">Slug</p>
            <code className="mt-1 block break-all rounded bg-muted px-2 py-1 text-xs" dir="ltr">{item.slug}</code>
            <p className="mt-3 text-xs font-medium text-muted-foreground">描述</p>
            <p className="mt-1 break-words text-sm leading-6 text-muted-foreground">{item.description || "暂无描述"}</p>
          </article>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={() => applyDraft(false)}>应用到空白字段</Button>
        <Button type="button" variant="outline" className="border-amber-400 text-amber-700 hover:bg-amber-50 dark:text-amber-300" onClick={() => setConfirmOverwrite(true)}>覆盖已有内容并应用</Button>
      </div>
    </div>
  ) : null;

  const overwriteDialog = confirmOverwrite ? (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4" role="alertdialog" aria-modal="true" aria-labelledby="category-ai-overwrite-title">
          <div className="w-full max-w-md rounded-xl border bg-background p-5 shadow-2xl">
            <h3 id="category-ai-overwrite-title" className="text-lg font-semibold">覆盖已有多语言内容？</h3>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">这会覆盖当前表单中已有的多语言名称和描述。{overwriteSlug ? "已勾选允许覆盖，现有 Slug 也会被替换。" : "现有 Slug 不会被覆盖。"}尚未保存的内容可能被替换。</p>
            <div className="mt-5 flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => setConfirmOverwrite(false)}>取消</Button>
              <Button type="button" className="bg-amber-600 hover:bg-amber-700" onClick={() => applyDraft(true)}>确认覆盖并应用</Button>
            </div>
          </div>
        </div>
      ) : null;

  if (embedded) {
    return (
      <>
        <section data-category-ai-control="content" className={`order-1 rounded-md border bg-background p-4 xl:col-span-7 ${className}`}>{controlContent}</section>
        {draftContent ? <section data-category-ai-result="content" className="order-2 col-span-full rounded-md border bg-muted/10 p-4">{draftContent}</section> : null}
        {overwriteDialog}
      </>
    );
  }

  return (
    <details className={`rounded-lg border bg-muted/20 ${className}`} open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer list-none p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold">AI 多语言补全</h3>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">根据已有语言补全缺失内容，默认不覆盖现有字段。</p>
          </div>
          <span className="rounded-md border bg-background px-2.5 py-1 text-xs text-muted-foreground">
            {missingCount ? `缺少 ${missingCount} 种已启用语言 · 展开使用` : "已完成 · 展开使用"}
          </span>
        </div>
      </summary>
      <div className={`${compact ? "px-4 pb-4" : "border-t p-4"} space-y-4`}>{controlContent}{draftContent}</div>
      {overwriteDialog}
    </details>
  );
}
