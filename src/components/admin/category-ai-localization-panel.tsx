"use client";

import { useEffect, useState, useTransition } from "react";
import { routing, type Locale } from "@/i18n/routing";
import { generateCategoryLocalizationDraft } from "@/lib/admin/category-ai-localization-actions";
import type { CategoryLocalizationDraft } from "@/lib/ai/deepseek-category-localization";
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

export type CategoryTranslationValue = {
  name: string;
  description: string;
};

export type CategorySeoFormValue = {
  title: string;
  focusKeyword: string;
  description: string;
};

export type CategoryFormValues = {
  name: string;
  slug: string;
  description: string;
  translations: Record<CategoryTranslationLocale, CategoryTranslationValue>;
  seo: Record<Locale, CategorySeoFormValue>;
};

export type CategoryAiApplyOptions = {
  overwriteExisting: boolean;
  overwriteSlug: boolean;
};

function localeValue(values: CategoryFormValues, locale: Locale) {
  if (locale === "en") {
    return {
      name: values.name,
      description: values.description
    };
  }

  return values.translations[locale as CategoryTranslationLocale] ?? { name: "", description: "" };
}

export function pickDefaultCategorySourceLocale(values: CategoryFormValues): Locale {
  if (values.translations.zh.name.trim()) return "zh";
  if (values.name.trim()) return "en";

  const firstWithName = routing.locales.find((locale) => localeValue(values, locale).name.trim());
  return firstWithName ?? "zh";
}

export function emptyCategoryFormValues(): CategoryFormValues {
  return {
    name: "",
    slug: "",
    description: "",
    translations: Object.fromEntries(
      categoryTranslationLocales.map((locale) => [locale, { name: "", description: "" }])
    ) as Record<CategoryTranslationLocale, CategoryTranslationValue>,
    seo: Object.fromEntries(
      routing.locales.map((locale) => [locale, { title: "", focusKeyword: "", description: "" }])
    ) as Record<Locale, CategorySeoFormValue>
  };
}

export function applyCategoryLocalizationDraft(
  current: CategoryFormValues,
  draft: CategoryLocalizationDraft,
  options: CategoryAiApplyOptions
): CategoryFormValues {
  const next: CategoryFormValues = {
    ...current,
    translations: { ...current.translations },
    seo: { ...current.seo }
  };

  const shouldFill = (value: string) => options.overwriteExisting || !value.trim();
  const english = draft.translations.find((item) => item.locale === "en");

  if (english) {
    if (shouldFill(next.name)) next.name = english.name;
    if (shouldFill(next.description)) next.description = english.description;
  }

  if (options.overwriteSlug || (draft.slug && !next.slug.trim())) {
    next.slug = draft.slug;
  }

  for (const translation of draft.translations) {
    if (translation.locale === "en") continue;

    const locale = translation.locale as CategoryTranslationLocale;
    const currentTranslation = next.translations[locale] ?? { name: "", description: "" };
    next.translations[locale] = {
      name: shouldFill(currentTranslation.name) ? translation.name : currentTranslation.name,
      description: shouldFill(currentTranslation.description) ? translation.description : currentTranslation.description
    };
  }

  return next;
}

export function CategoryAiLocalizationPanel({
  mode,
  values,
  defaultSourceLocale,
  onApply,
  submitFormId,
  submitButtonLabel,
  className = ""
}: {
  mode: "create" | "edit";
  values: CategoryFormValues;
  defaultSourceLocale?: Locale;
  onApply: (draft: CategoryLocalizationDraft, options: CategoryAiApplyOptions) => void;
  submitFormId?: string;
  submitButtonLabel?: string;
  className?: string;
}) {
  const [sourceLocale, setSourceLocale] = useState<Locale>(defaultSourceLocale ?? "zh");
  const [manualSourceName, setManualSourceName] = useState("");
  const [manualSourceDescription, setManualSourceDescription] = useState("");
  const [generateSlug, setGenerateSlug] = useState(true);
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const [overwriteSlug, setOverwriteSlug] = useState(false);
  const [draft, setDraft] = useState<CategoryLocalizationDraft | null>(null);
  const [hasAppliedDraft, setHasAppliedDraft] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const source = mode === "create"
    ? { name: manualSourceName, description: manualSourceDescription }
    : localeValue(values, sourceLocale);

  useEffect(() => {
    if (defaultSourceLocale) {
      setSourceLocale(defaultSourceLocale);
    }
  }, [defaultSourceLocale]);

  function generate() {
    setMessage(null);
    setDraft(null);
    setHasAppliedDraft(false);

    if (!source.name.trim()) {
      setMessage({
        type: "error",
        text: mode === "create" ? "请先填写源分类名称。" : "当前源语言名称为空，请先填写后再生成。"
      });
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
        text: mode === "create"
          ? "AI 多语言分类草稿已生成，请预览后再应用到新增表单。"
          : "AI 多语言补全草稿已生成，默认不会覆盖已有字段。"
      });
    });
  }

  function applyDraft() {
    if (!draft) return;
    onApply(draft, {
      overwriteExisting,
      overwriteSlug
    });
    setHasAppliedDraft(true);
    setMessage({
      type: "success",
      text: mode === "create"
        ? "AI 内容已应用到新增分类表单，请检查后保存。"
        : "AI 内容已应用到当前表单，请检查后保存。"
    });
  }

  const messageClass = message?.type === "error"
    ? "border-red-200 bg-red-50 text-red-800"
    : message?.type === "success"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : "border-blue-200 bg-blue-50 text-blue-800";

  return (
    <div className={`space-y-4 rounded-md border bg-muted/20 p-4 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">{mode === "create" ? "AI 生成多语言分类" : "AI 补全多语言"}</h3>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            {mode === "create"
              ? "输入源分类名称后，使用 DeepSeek 生成英文默认名称、slug 和多语言内容。AI 只填表，不会自动保存。"
              : "根据当前编辑表单里的源语言内容补全缺失语言。默认只填空字段，不覆盖已有内容。"}
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={generateSlug}
            onChange={(event) => setGenerateSlug(event.target.checked)}
          />
          {mode === "create" ? "生成全局 slug" : "生成候选 slug"}
        </label>
      </div>

      <div className="grid gap-3 md:grid-cols-[180px_1fr]">
        <label className="space-y-2 text-sm">
          <span className="font-medium">源语言</span>
          <select
            value={sourceLocale}
            onChange={(event) => setSourceLocale(event.target.value as Locale)}
            className="h-10 w-full rounded-md border bg-background px-3"
          >
            {routing.locales.map((locale) => (
              <option key={locale} value={locale}>{categoryLocaleLabels[locale]}</option>
            ))}
          </select>
        </label>

        {mode === "create" ? (
          <label className="space-y-2 text-sm">
            <span className="font-medium">源分类名称</span>
            <input
              data-category-ai-source-name
              value={manualSourceName}
              onChange={(event) => setManualSourceName(event.target.value)}
              placeholder="例如：工业遥控器"
              className="h-10 w-full rounded-md border bg-background px-3"
            />
          </label>
        ) : (
          <div className="space-y-2 text-sm">
            <span className="font-medium">当前源内容</span>
            <div className="rounded-md border bg-background px-3 py-2 text-sm">
              <p className="font-medium">{source.name || "该语言名称为空"}</p>
              <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{source.description || "该语言暂无描述"}</p>
            </div>
          </div>
        )}
      </div>

      {mode === "create" ? (
        <label className="block space-y-2 text-sm">
          <span className="font-medium">源分类描述（可选）</span>
          <textarea
            value={manualSourceDescription}
            onChange={(event) => setManualSourceDescription(event.target.value)}
            placeholder="可填写分类用途、产品范围或目标客户，AI 会据此生成更自然的多语言描述。"
            className="min-h-20 w-full rounded-md border bg-background px-3 py-2"
          />
        </label>
      ) : null}

      <div className="grid gap-2 rounded-md border bg-background p-3 text-xs text-muted-foreground md:grid-cols-2">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={overwriteExisting}
            onChange={(event) => setOverwriteExisting(event.target.checked)}
          />
          允许覆盖已有名称 / 描述字段
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={overwriteSlug}
            onChange={(event) => setOverwriteSlug(event.target.checked)}
          />
          {mode === "edit" ? "允许覆盖已有 slug" : "允许覆盖 slug 字段"}
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={generate} disabled={pending}>
          {pending ? "生成中..." : mode === "create" ? "生成多语言草稿" : "生成补全草稿"}
        </Button>
        {draft ? (
          <Button type="button" variant="outline" onClick={applyDraft}>
            应用到表单
          </Button>
        ) : null}
        <span className="text-xs text-muted-foreground">应用后仍需点击「保存」才会写入数据库。</span>
      </div>

      {message ? (
        <div className={`rounded-md border px-3 py-2 text-sm ${messageClass}`} role={message.type === "error" ? "alert" : "status"}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{message.text}</span>
            {hasAppliedDraft && submitFormId ? (
              <Button type="submit" form={submitFormId} size="sm">
                {submitButtonLabel ?? (mode === "create" ? "保存新分类" : "保存当前分类")}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {draft ? (
        <div className="space-y-3 rounded-md border bg-background p-3">
          <div className="grid gap-2 text-sm md:grid-cols-[140px_1fr]">
            <span className="font-medium text-muted-foreground">候选 slug</span>
            <code className="break-all rounded bg-muted px-2 py-1 text-xs">{draft.slug}</code>
          </div>
          <div className="overflow-x-auto rounded-md border">
            <table className="min-w-[720px] w-full text-left text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-3 py-2 font-medium">语言</th>
                  <th className="px-3 py-2 font-medium">名称</th>
                  <th className="px-3 py-2 font-medium">描述</th>
                </tr>
              </thead>
              <tbody>
                {draft.translations.map((item) => (
                  <tr key={item.locale} className="border-t align-top">
                    <td className="whitespace-nowrap px-3 py-2">{categoryLocaleLabels[item.locale]}</td>
                    <td className="px-3 py-2 font-medium">{item.name}</td>
                    <td className="px-3 py-2 text-muted-foreground">{item.description || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
