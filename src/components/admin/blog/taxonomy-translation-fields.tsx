"use client";

import { useMemo, useState } from "react";
import { routing, type Locale } from "@/i18n/routing";
import { getBlogEditorLocaleOrder, normalizeBlogEditorLocale } from "@/lib/blog-settings-types";

type TaxonomyTranslation = {
  locale: string;
  name: string;
  slug: string;
  description: string | null;
  seoTitle: string | null;
  focusKeyword: string | null;
  metaDescription: string | null;
};

const localeLabels: Record<Locale, string> = {
  zh: "中文",
  en: "English",
  es: "Español",
  fr: "Français",
  ru: "Русский",
  ar: "العربية"
};

function TaxonomyFields({
  locale,
  value,
  entityLabel,
  onCompletionChange
}: {
  locale: Locale;
  value?: TaxonomyTranslation;
  entityLabel: "分类" | "标签";
  onCompletionChange: (locale: Locale, field: "name" | "slug", value: string) => void;
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <label className="space-y-2 text-sm"><span className="font-medium">名称</span><input name={`name_${locale}`} defaultValue={value?.name || ""} onChange={(event) => onCompletionChange(locale, "name", event.target.value)} placeholder={`${entityLabel}名称`} className="h-10 w-full rounded-md border bg-background px-3" /></label>
      <label className="space-y-2 text-sm"><span className="font-medium">Slug</span><input name={`slug_${locale}`} defaultValue={value?.slug || ""} onChange={(event) => onCompletionChange(locale, "slug", event.target.value)} placeholder="lowercase-slug" className="h-10 w-full rounded-md border bg-background px-3 font-mono" /></label>
      <label className="space-y-2 text-sm md:col-span-2"><span className="font-medium">描述</span><textarea name={`description_${locale}`} defaultValue={value?.description || ""} rows={3} className="w-full rounded-md border bg-background px-3 py-2" /></label>
      <label className="space-y-2 text-sm"><span className="font-medium">SEO Title</span><input name={`seoTitle_${locale}`} defaultValue={value?.seoTitle || ""} className="h-10 w-full rounded-md border bg-background px-3" /></label>
      <label className="space-y-2 text-sm"><span className="font-medium">Focus Keyword</span><input name={`focusKeyword_${locale}`} defaultValue={value?.focusKeyword || ""} className="h-10 w-full rounded-md border bg-background px-3" /></label>
      <label className="space-y-2 text-sm md:col-span-2"><span className="font-medium">Meta Description</span><textarea name={`metaDescription_${locale}`} defaultValue={value?.metaDescription || ""} rows={3} className="w-full rounded-md border bg-background px-3 py-2" /><span className="block text-xs text-muted-foreground">建議 120–160 字符。</span></label>
    </div>
  );
}

export function TaxonomyTranslationFields({
  translations,
  entityLabel,
  defaultEditorLocale = "zh"
}: {
  translations: TaxonomyTranslation[];
  entityLabel: "分类" | "标签";
  defaultEditorLocale?: Locale;
}) {
  const primaryLocale = normalizeBlogEditorLocale(defaultEditorLocale);
  const localeOrder = getBlogEditorLocaleOrder(primaryLocale);
  const secondaryLocales = localeOrder.slice(1);
  const values = useMemo(() => new Map(translations.map((item) => [item.locale, item])), [translations]);
  const [activeLocale, setActiveLocale] = useState<Locale>(secondaryLocales[0]);
  const [completion, setCompletion] = useState<Record<string, { name: string; slug: string }>>(() =>
    Object.fromEntries(routing.locales.map((locale) => [locale, {
      name: values.get(locale)?.name || "",
      slug: values.get(locale)?.slug || ""
    }]))
  );
  const completedLocales = localeOrder.filter((locale) => completion[locale]?.name && completion[locale]?.slug);

  function updateCompletion(locale: Locale, field: "name" | "slug", value: string) {
    setCompletion((current) => ({ ...current, [locale]: { ...current[locale], [field]: value } }));
  }

  return (
    <div className="space-y-4">
      <section className="space-y-4 rounded-md border bg-muted/20 p-4">
        <div className="flex items-center justify-between gap-3"><h3 className="font-semibold">主语言 · {localeLabels[primaryLocale]}</h3><span className="text-xs text-muted-foreground">{primaryLocale} {completedLocales.includes(primaryLocale) ? "✓" : "-"}</span></div>
        <TaxonomyFields locale={primaryLocale} value={values.get(primaryLocale)} entityLabel={entityLabel} onCompletionChange={updateCompletion} />
      </section>
      <details className="rounded-md border bg-muted/10">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-medium"><span>多語言內容</span><span className="text-sm text-muted-foreground">{completedLocales.length}/6 已完成</span></summary>
        <div className="border-t p-4">
          <div className="mb-4 flex gap-1 overflow-x-auto pb-1">
            {secondaryLocales.map((locale) => <button key={locale} type="button" onClick={() => setActiveLocale(locale)} className={activeLocale === locale ? "whitespace-nowrap rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground" : "whitespace-nowrap rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted"}>{localeLabels[locale]} {completion[locale]?.name && completion[locale]?.slug ? "✓" : "-"}</button>)}
          </div>
          {secondaryLocales.map((locale) => <div key={locale} className={activeLocale === locale ? "block" : "hidden"}><TaxonomyFields locale={locale} value={values.get(locale)} entityLabel={entityLabel} onCompletionChange={updateCompletion} /></div>)}
        </div>
      </details>
    </div>
  );
}
