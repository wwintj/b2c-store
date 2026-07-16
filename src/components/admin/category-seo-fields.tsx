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
import { Button } from "@/components/ui/button";
import {
  categoryLocaleLabels,
  type CategoryFormValues,
  type CategorySeoFormValue
} from "@/components/admin/category-ai-localization-panel";

function categoryLocaleValue(values: CategoryFormValues, locale: Locale) {
  if (locale === "en") {
    return {
      name: values.name,
      description: values.description
    };
  }

  const translation = values.translations[locale as keyof typeof values.translations];
  return {
    name: translation?.name ?? "",
    description: translation?.description ?? ""
  };
}

function updateSeoValue(
  values: CategoryFormValues,
  locale: Locale,
  field: keyof CategorySeoFormValue,
  value: string
): CategoryFormValues {
  return {
    ...values,
    seo: {
      ...values.seo,
      [locale]: {
        ...values.seo[locale],
        [field]: value
      }
    }
  };
}

function applySeoDraft(
  current: CategoryFormValues,
  draft: Partial<Record<Locale, CategorySeoEntry>>,
  overwriteExisting: boolean
): CategoryFormValues {
  const next: CategoryFormValues = {
    ...current,
    seo: { ...current.seo }
  };
  const shouldFill = (value: string) => overwriteExisting || !value.trim();

  for (const locale of routing.locales) {
    const entry = draft[locale];
    if (!entry) continue;

    const currentSeo = next.seo[locale] ?? { title: "", focusKeyword: "", description: "" };
    next.seo[locale] = {
      title: entry.title && shouldFill(currentSeo.title) ? entry.title : currentSeo.title,
      focusKeyword: entry.focusKeyword && shouldFill(currentSeo.focusKeyword) ? entry.focusKeyword : currentSeo.focusKeyword,
      description: entry.description && shouldFill(currentSeo.description) ? entry.description : currentSeo.description
    };
  }

  return next;
}

export function CategorySeoFields({
  values,
  onChange,
  submitFormId,
  submitButtonLabel
}: {
  values: CategoryFormValues;
  onChange: (updater: (current: CategoryFormValues) => CategoryFormValues) => void;
  submitFormId?: string;
  submitButtonLabel?: string;
}) {
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const [draft, setDraft] = useState<Partial<Record<Locale, CategorySeoEntry>> | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [hasAppliedDraft, setHasAppliedDraft] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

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

  function applyDraft() {
    if (!draft) return;
    onChange((current) => applySeoDraft(current, draft, overwriteExisting));
    setHasAppliedDraft(true);
    setMessage({ type: "success", text: "AI SEO 已填入当前表单，请点击保存分类后才会写入数据库。" });
  }

  const messageClass = message?.type === "error"
    ? "border-red-200 bg-red-50 text-red-800"
    : message?.type === "success"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : "border-blue-200 bg-blue-50 text-blue-800";

  return (
    <details className="rounded-md border bg-background p-4" open>
      <summary className="cursor-pointer list-none">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold">SEO 设置</h3>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              用于分类页搜索结果展示，不改变前台产品列表视觉。建议 SEO Title 50-70 字符，Meta Description 120-160 字符。
            </p>
          </div>
          <span className="rounded-md border px-2 py-1 text-xs text-muted-foreground">展开 / 收起</span>
        </div>
      </summary>

      <div className="mt-4 space-y-4">
        <div className="rounded-md border bg-muted/20 p-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium">AI 生成多语言 SEO</p>
              <p className="mt-1 text-xs text-muted-foreground">AI 只填入当前表单，不会自动保存；默认不覆盖已有 SEO 字段。</p>
            </div>
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={overwriteExisting}
                onChange={(event) => setOverwriteExisting(event.target.checked)}
              />
              覆盖已有 SEO 字段
            </label>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Button type="button" onClick={generate} disabled={pending}>
              {pending ? "生成中..." : "AI 生成分类 SEO"}
            </Button>
            {draft ? (
              <Button type="button" variant="outline" onClick={applyDraft}>
                应用到表单
              </Button>
            ) : null}
            <span className="text-xs text-muted-foreground">应用后仍需点击「保存分类」。</span>
          </div>
          {message ? (
            <div className={`mt-3 rounded-md border px-3 py-2 text-sm ${messageClass}`} role={message.type === "error" ? "alert" : "status"}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>{message.text}</span>
                {hasAppliedDraft && submitFormId ? (
                  <Button type="submit" form={submitFormId} size="sm">
                    {submitButtonLabel ?? "保存分类"}
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}
          {warnings.length ? (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-amber-700">
              {warnings.map((warning) => <li key={warning}>{warning}</li>)}
            </ul>
          ) : null}
          {draft ? (
            <div className="mt-3 overflow-x-auto rounded-md border bg-background">
              <table className="min-w-[760px] w-full text-left text-xs">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="px-3 py-2 font-medium">语言</th>
                    <th className="px-3 py-2 font-medium">SEO Title</th>
                    <th className="px-3 py-2 font-medium">Focus Keyword</th>
                    <th className="px-3 py-2 font-medium">Meta Description</th>
                  </tr>
                </thead>
                <tbody>
                  {routing.locales.map((locale) => (
                    <tr key={locale} className="border-t align-top">
                      <td className="whitespace-nowrap px-3 py-2 font-medium">{categoryLocaleLabels[locale]}</td>
                      <td className="px-3 py-2">{draft[locale]?.title || "—"}</td>
                      <td className="px-3 py-2">{draft[locale]?.focusKeyword || "—"}</td>
                      <td className="px-3 py-2 text-muted-foreground">{draft[locale]?.description || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          {routing.locales.map((locale) => {
            const seo = values.seo[locale];

            return (
              <fieldset key={locale} className="grid gap-3 rounded-md border p-3">
                <legend className="px-1 text-xs font-medium">{categoryLocaleLabels[locale]}</legend>
                <label className="space-y-1 text-sm">
                  <span className="font-medium">SEO Title</span>
                  <input
                    name={`seo_${locale}_title`}
                    value={seo.title}
                    maxLength={categorySeoTitleMaxLength}
                    onChange={(event) => onChange((current) => updateSeoValue(current, locale, "title", event.target.value))}
                    className="h-9 w-full rounded-md border bg-background px-2"
                  />
                  <span className="block text-xs text-muted-foreground">{seo.title.length}/{categorySeoTitleMaxLength}</span>
                </label>
                <label className="space-y-1 text-sm">
                  <span className="font-medium">Focus Keyword</span>
                  <input
                    name={`seo_${locale}_focusKeyword`}
                    value={seo.focusKeyword}
                    maxLength={categorySeoFocusKeywordMaxLength}
                    onChange={(event) => onChange((current) => updateSeoValue(current, locale, "focusKeyword", event.target.value))}
                    className="h-9 w-full rounded-md border bg-background px-2"
                  />
                  <span className="block text-xs text-muted-foreground">{seo.focusKeyword.length}/{categorySeoFocusKeywordMaxLength}</span>
                </label>
                <label className="space-y-1 text-sm">
                  <span className="font-medium">Meta Description</span>
                  <textarea
                    name={`seo_${locale}_description`}
                    value={seo.description}
                    maxLength={categorySeoDescriptionMaxLength}
                    onChange={(event) => onChange((current) => updateSeoValue(current, locale, "description", event.target.value))}
                    className="min-h-20 w-full rounded-md border bg-background px-2 py-2"
                  />
                  <span className="block text-xs text-muted-foreground">{seo.description.length}/{categorySeoDescriptionMaxLength}</span>
                </label>
              </fieldset>
            );
          })}
        </div>
      </div>
    </details>
  );
}
