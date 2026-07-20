"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AdminToast } from "@/components/admin/admin-toast";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/routing";
import { generateMediaSeoLocalizationDraft } from "@/lib/admin/media-seo-ai-actions";
import { updateLocalizedMediaSeoMetadata } from "@/lib/admin/media-actions";
import {
  mediaSeoFieldLimits,
  mediaSeoLocaleStatus,
  normalizeMediaLocalizedSeo,
  type MediaLocalizedSeo,
  type MediaLocalizedSeoEntry,
  type MediaSeoField
} from "@/lib/media-localized-seo";

const localeLabels: Record<Locale, string> = {
  en: "English",
  zh: "中文",
  es: "Español",
  fr: "Français",
  ru: "Русский",
  ar: "العربية"
};

const emptyEntry: MediaLocalizedSeoEntry = { alt: "", title: "", caption: "", description: "" };
const statusLabels = { complete: "已完成", partial: "部分完成", empty: "未填写" } as const;

function orderedLocales(enabledLocales: Locale[], defaultLocale: Locale) {
  return [defaultLocale, ...enabledLocales.filter((locale) => locale !== defaultLocale)];
}

export function LocalizedMediaSeoEditor({
  id,
  productId = "",
  source,
  initialLocalizedSeo,
  fallbackLocalizedSeo,
  legacyValues,
  recommendedFileName = "",
  enabledLocales,
  defaultLocale,
  showRecommendedFileName = true,
  refreshAfterSave = false
}: {
  id: string;
  productId?: string;
  source: "library" | "productImage";
  initialLocalizedSeo: MediaLocalizedSeo;
  fallbackLocalizedSeo?: MediaLocalizedSeo;
  legacyValues?: Partial<MediaLocalizedSeoEntry>;
  recommendedFileName?: string;
  enabledLocales: Locale[];
  defaultLocale: Locale;
  showRecommendedFileName?: boolean;
  refreshAfterSave?: boolean;
}) {
  const router = useRouter();
  const locales = useMemo(() => orderedLocales(enabledLocales.length ? enabledLocales : [defaultLocale], defaultLocale), [defaultLocale, enabledLocales]);
  const [activeLocale, setActiveLocale] = useState<Locale>(locales[0] ?? defaultLocale);
  const [localizedSeo, setLocalizedSeo] = useState<MediaLocalizedSeo>(() => normalizeMediaLocalizedSeo(initialLocalizedSeo));
  const [savedSeo, setSavedSeo] = useState<MediaLocalizedSeo>(() => normalizeMediaLocalizedSeo(initialLocalizedSeo));
  const [fileName, setFileName] = useState(recommendedFileName);
  const [savedFileName, setSavedFileName] = useState(recommendedFileName);
  const [pending, startTransition] = useTransition();
  const [aiPending, startAiTransition] = useTransition();
  const [overwrite, setOverwrite] = useState(false);
  const [aiDraft, setAiDraft] = useState<Array<{ locale: Locale; seo: MediaLocalizedSeoEntry }> | null>(null);
  const [feedback, setFeedback] = useState<{ id: number; type: "success" | "error"; message: string } | null>(null);
  const values = localizedSeo[activeLocale] ?? emptyEntry;
  const savedValues = savedSeo[activeLocale] ?? emptyEntry;
  const fieldErrors = Object.fromEntries(
    (Object.keys(mediaSeoFieldLimits) as MediaSeoField[])
      .filter((field) => values[field].trim().length > mediaSeoFieldLimits[field])
      .map((field) => [field, `${field} 不能超过 ${mediaSeoFieldLimits[field]} 个字符。`])
  ) as Partial<Record<MediaSeoField, string>>;
  const dirty = JSON.stringify(values) !== JSON.stringify(savedValues) || fileName.trim() !== savedFileName.trim();
  const showsLegacyFallback = Boolean(legacyValues && (Object.keys(mediaSeoFieldLimits) as MediaSeoField[]).some(
    (field) => !values[field].trim() && legacyValues[field]?.trim()
  ));
  const libraryFallback = fallbackLocalizedSeo?.[activeLocale];

  function updateField(field: MediaSeoField, value: string) {
    setLocalizedSeo((current) => ({
      ...current,
      [activeLocale]: { ...(current[activeLocale] ?? emptyEntry), [field]: value }
    }));
  }

  function save() {
    if (Object.keys(fieldErrors).length) {
      setFeedback({ id: Date.now(), type: "error", message: "图片 SEO 保存失败，请检查标红字段。" });
      return;
    }
    startTransition(async () => {
      const formData = new FormData();
      formData.set("id", id);
      formData.set("productId", productId);
      formData.set("source", source);
      formData.set("locale", activeLocale);
      formData.set("recommendedFileName", fileName);
      for (const field of Object.keys(emptyEntry) as MediaSeoField[]) formData.set(field, values[field]);
      const result = await updateLocalizedMediaSeoMetadata(formData);
      if (!result.ok) {
        const message = result.error === "not_found"
          ? "图片不存在或不属于当前产品。"
          : result.error === "validation_failed"
            ? "图片 SEO 保存失败，请检查标红字段。"
            : "图片 SEO 保存失败，请稍后重试。";
        setFeedback({ id: Date.now(), type: "error", message });
        return;
      }
      setLocalizedSeo((current) => ({ ...current, [activeLocale]: result.entry }));
      setSavedSeo((current) => ({ ...current, [activeLocale]: result.entry }));
      setFileName(fileName.trim());
      setSavedFileName(fileName.trim());
      setFeedback({ id: Date.now(), type: "success", message: `${localeLabels[activeLocale]} 图片 SEO 信息已保存。` });
      const hasOtherDirtyLocales = locales.some((locale) => locale !== activeLocale
        && JSON.stringify(localizedSeo[locale] ?? emptyEntry) !== JSON.stringify(savedSeo[locale] ?? emptyEntry));
      if (refreshAfterSave && !hasOtherDirtyLocales) router.refresh();
    });
  }

  function generate() {
    startAiTransition(async () => {
      const formData = new FormData();
      formData.set("imageId", id);
      formData.set("sourceLocale", activeLocale);
      for (const field of Object.keys(emptyEntry) as MediaSeoField[]) formData.set(field, values[field]);
      const result = await generateMediaSeoLocalizationDraft(formData);
      if (!result.ok) {
        setFeedback({ id: Date.now(), type: "error", message: result.error });
        return;
      }
      setAiDraft(result.draft.translations);
      setFeedback({ id: Date.now(), type: "success", message: "图片 SEO 翻译草稿已生成，请预览后应用。" });
    });
  }

  function applyDraft() {
    if (!aiDraft) return;
    setLocalizedSeo((current) => {
      const next = { ...current };
      for (const item of aiDraft) {
        const existing = next[item.locale] ?? emptyEntry;
        next[item.locale] = Object.fromEntries(
          (Object.keys(emptyEntry) as MediaSeoField[]).map((field) => [field, overwrite || !existing[field].trim() ? item.seo[field] : existing[field]])
        ) as MediaLocalizedSeoEntry;
      }
      return next;
    });
    setAiDraft(null);
    setFeedback({ id: Date.now(), type: "success", message: "AI 草稿已应用到图片 SEO 表单，请逐个语言保存后生效。" });
  }

  function handleTabKey(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const delta = event.key === "ArrowRight" ? 1 : -1;
    const next = (index + delta + locales.length) % locales.length;
    setActiveLocale(locales[next]);
    document.getElementById(`media-seo-tab-${id}-${locales[next]}`)?.focus();
  }

  return (
    <section className="space-y-4 rounded-md border bg-background p-4">
      {feedback ? <AdminToast key={feedback.id} type={feedback.type} message={feedback.message} /> : null}
      <div>
        <h4 className="font-semibold">多语言图片 SEO</h4>
        <p className="mt-1 text-xs text-muted-foreground">产品专属内容优先于媒体库默认值；每种语言独立即时保存。</p>
      </div>

      {showRecommendedFileName ? (
        <label className="block space-y-1 text-sm">
          <span className="font-medium">Recommended File Name（全局）</span>
          <input value={fileName} onChange={(event) => setFileName(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3" />
        </label>
      ) : null}

      <div role="tablist" aria-label="图片 SEO 语言" className="flex flex-wrap gap-2">
        {locales.map((locale, index) => {
          const status = mediaSeoLocaleStatus(localizedSeo, locale);
          return (
            <button
              id={`media-seo-tab-${id}-${locale}`}
              key={locale}
              type="button"
              role="tab"
              aria-selected={activeLocale === locale}
              aria-controls={`media-seo-panel-${id}`}
              tabIndex={activeLocale === locale ? 0 : -1}
              onKeyDown={(event) => handleTabKey(event, index)}
              onClick={() => setActiveLocale(locale)}
              className={`rounded-md border px-3 py-2 text-sm ${activeLocale === locale ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted"}`}
            >
              <span>{localeLabels[locale]}</span>
              <span className="ms-2 text-xs opacity-80">{statusLabels[status]}</span>
            </button>
          );
        })}
      </div>

      <div id={`media-seo-panel-${id}`} role="tabpanel" aria-labelledby={`media-seo-tab-${id}-${activeLocale}`} dir={activeLocale === "ar" ? "rtl" : "ltr"} className="grid gap-3 sm:grid-cols-2">
        {showsLegacyFallback ? (
          <p className="rounded-md border border-blue-200 bg-blue-50 p-3 text-xs text-blue-800 sm:col-span-2" dir="ltr">
            当前前台会使用旧版全局图片 SEO 作为 fallback；保存后将写入 {localeLabels[activeLocale]} 本地化字段。
          </p>
        ) : null}
        {source === "productImage" && libraryFallback && Object.values(libraryFallback).some(Boolean) ? (
          <p className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 sm:col-span-2" dir="ltr">
            该图片关联的媒体库资产已有 {localeLabels[activeLocale]} 通用 SEO；产品当前语言留空字段会逐字段使用媒体库内容 fallback。
          </p>
        ) : null}
        <MediaSeoFieldInput idPrefix={`${id}-${activeLocale}`} field="alt" label="Alternative Text (ALT)" value={values.alt} error={fieldErrors.alt} onChange={updateField} help="描述图片中真实可见的产品或场景，避免关键词堆砌。" />
        <MediaSeoFieldInput idPrefix={`${id}-${activeLocale}`} field="title" label="Title" value={values.title} error={fieldErrors.title} onChange={updateField} help="可选的图片标题，保持简洁。" />
        <MediaSeoFieldInput idPrefix={`${id}-${activeLocale}`} field="caption" label="Caption" value={values.caption} error={fieldErrors.caption} onChange={updateField} help="非空时会显示在产品图片下方。" multiline />
        <MediaSeoFieldInput idPrefix={`${id}-${activeLocale}`} field="description" label="Description" value={values.description} error={fieldErrors.description} onChange={updateField} help="用于后台媒体管理和图片 SEO 说明。" multiline />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" disabled={!dirty || pending || aiPending} onClick={save}>
          {pending ? "保存中..." : `保存 ${localeLabels[activeLocale]} 图片 SEO`}
        </Button>
        <Button type="button" size="sm" variant="outline" disabled={pending || aiPending} onClick={generate}>
          {aiPending ? "AI 翻译中..." : "AI 翻译图片 SEO"}
        </Button>
        <span className={`text-xs ${dirty ? "text-amber-700" : "text-muted-foreground"}`}>{dirty ? "当前图片有未保存修改" : "当前语言已保存"}</span>
      </div>

      {aiDraft ? (
        <div className="space-y-3 rounded-md border border-blue-200 bg-blue-50/50 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="text-sm">AI 翻译预览</strong>
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={overwrite} onChange={(event) => setOverwrite(event.target.checked)} />覆盖已有翻译</label>
          </div>
          <div className="grid gap-2 md:grid-cols-2">
            {aiDraft.map((item) => <div key={item.locale} className="rounded border bg-background p-2 text-xs" dir={item.locale === "ar" ? "rtl" : "ltr"}><strong>{localeLabels[item.locale]}</strong><p className="mt-1 line-clamp-2">ALT：{item.seo.alt || "（空）"}</p><p className="mt-1 line-clamp-2">Description：{item.seo.description || "（空）"}</p></div>)}
          </div>
          <Button type="button" size="sm" onClick={applyDraft}>应用到表单</Button>
        </div>
      ) : null}
    </section>
  );
}

function MediaSeoFieldInput({ idPrefix, field, label, value, error, help, multiline = false, onChange }: { idPrefix: string; field: MediaSeoField; label: string; value: string; error?: string; help: string; multiline?: boolean; onChange: (field: MediaSeoField, value: string) => void }) {
  const errorId = `media-seo-${idPrefix}-${field}-error`;
  const className = `w-full rounded-md border bg-background px-3 py-2 ${error ? "border-destructive" : ""}`;
  return (
    <label className={`space-y-1 text-sm ${multiline ? "sm:col-span-2" : ""}`}>
      <span className="font-medium">{label}</span>
      {multiline
        ? <textarea rows={field === "description" ? 4 : 2} value={value} onChange={(event) => onChange(field, event.target.value)} aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined} className={className} />
        : <input value={value} onChange={(event) => onChange(field, event.target.value)} aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined} className={`h-10 ${className}`} />}
      <span className="block text-xs text-muted-foreground">{help} {value.trim().length}/{mediaSeoFieldLimits[field]}</span>
      {error ? <span id={errorId} className="block text-xs text-destructive">{error}</span> : null}
    </label>
  );
}
