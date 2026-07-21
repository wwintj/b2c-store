"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AdminToast } from "@/components/admin/admin-toast";
import { useAdminUnsavedChanges } from "@/components/admin/unsaved-changes-provider";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/routing";
import { generateMediaSeoLocalizationDraft } from "@/lib/admin/media-seo-ai-actions";
import { updateAllLocalizedMediaSeoMetadata, updateLocalizedMediaSeoMetadata } from "@/lib/admin/media-actions";
import {
  getDirtyMediaSeoLocales,
  mediaSeoEntryForLocale,
  mediaSeoFieldLimits,
  mediaSeoLocaleStatus,
  mergeMediaLocalizedSeoEntries,
  mergeMediaSeoAiDrafts,
  normalizeMediaLocalizedSeo,
  validateMediaSeoEntry,
  type MediaLocalizedSeo,
  type MediaLocalizedSeoEntry,
  type MediaSeoField,
  type MediaSeoLocaleErrors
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
const fields = Object.keys(emptyEntry) as MediaSeoField[];
type AiDraftItem = { locale: Locale; seo: MediaLocalizedSeoEntry };

function orderedLocales(enabledLocales: Locale[], defaultLocale: Locale) {
  return [defaultLocale, ...enabledLocales.filter((locale) => locale !== defaultLocale)];
}

function entriesForLocales(value: MediaLocalizedSeo, locales: Locale[]) {
  return Object.fromEntries(locales.map((locale) => [locale, mediaSeoEntryForLocale(value, locale)])) as Partial<Record<Locale, MediaLocalizedSeoEntry>>;
}

function draftEntryForLocale(value: MediaLocalizedSeo, locale: Locale): MediaLocalizedSeoEntry {
  const entry = value[locale];
  return Object.fromEntries(fields.map((field) => [field, typeof entry?.[field] === "string" ? entry[field] : ""])) as MediaLocalizedSeoEntry;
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
  compact = false,
  onSaved,
  returnContext
}: {
  id: string;
  productId?: string;
  source: "library" | "productImage" | "productMetadata";
  initialLocalizedSeo: MediaLocalizedSeo;
  fallbackLocalizedSeo?: MediaLocalizedSeo;
  legacyValues?: Partial<MediaLocalizedSeoEntry>;
  recommendedFileName?: string;
  enabledLocales: Locale[];
  defaultLocale: Locale;
  showRecommendedFileName?: boolean;
  compact?: boolean;
  onSaved?: () => void;
  returnContext?: string;
}) {
  const router = useRouter();
  const locales = useMemo(() => orderedLocales(enabledLocales.length ? enabledLocales : [defaultLocale], defaultLocale), [defaultLocale, enabledLocales]);
  const [activeLocale, setActiveLocale] = useState<Locale>(locales[0] ?? defaultLocale);
  const [drafts, setDrafts] = useState<MediaLocalizedSeo>(() => normalizeMediaLocalizedSeo(initialLocalizedSeo));
  const [savedSeo, setSavedSeo] = useState<MediaLocalizedSeo>(() => normalizeMediaLocalizedSeo(initialLocalizedSeo));
  const [fileName, setFileName] = useState(recommendedFileName);
  const [savedFileName, setSavedFileName] = useState(recommendedFileName);
  const [localeErrors, setLocaleErrors] = useState<Partial<Record<Locale, MediaSeoLocaleErrors>>>({});
  const [pending, startTransition] = useTransition();
  const [aiPending, startAiTransition] = useTransition();
  const [aiOpen, setAiOpen] = useState(false);
  const [aiSourceLocale, setAiSourceLocale] = useState<Locale>(activeLocale);
  const [aiTargetLocales, setAiTargetLocales] = useState<Locale[]>(locales.filter((locale) => locale !== activeLocale));
  const [aiSelectedLocales, setAiSelectedLocales] = useState<Locale[]>([]);
  const [aiMode, setAiMode] = useState<"fill" | "overwrite">("fill");
  const [aiDraft, setAiDraft] = useState<AiDraftItem[] | null>(null);
  const [feedback, setFeedback] = useState<{ id: number; type: "success" | "error"; message: string } | null>(null);
  const { setUnsavedChangesSource } = useAdminUnsavedChanges();

  function refreshAuditAfterSave() {
    onSaved?.();
    router.refresh();
  }

  const values = draftEntryForLocale(drafts, activeLocale);
  const dirtyLocales = useMemo(() => getDirtyMediaSeoLocales(drafts, savedSeo, locales), [drafts, locales, savedSeo]);
  const fileNameDirty = fileName.trim() !== savedFileName.trim();
  const hasDirty = dirtyLocales.length > 0 || fileNameDirty;
  const dirtySource = `localized-media-seo:${source}:${id}`;
  const localErrors = validateMediaSeoEntry(values).errors;
  const activeErrors = { ...localeErrors[activeLocale], ...localErrors };
  const savingCount = dirtyLocales.length || (fileNameDirty ? 1 : 0);
  const coverage = useMemo(() => {
    const counts = Object.fromEntries(fields.map((field) => [field, locales.filter((locale) => Boolean(mediaSeoEntryForLocale(drafts, locale)[field])).length])) as Record<MediaSeoField, number>;
    return { counts, completed: Object.values(counts).reduce((sum, count) => sum + count, 0), total: locales.length * fields.length };
  }, [drafts, locales]);
  const summaryIssues = useMemo(() => {
    const issues: string[] = [];
    for (const locale of locales) {
      const entry = mediaSeoEntryForLocale(drafts, locale);
      if (!entry.alt) issues.push(`${localeLabels[locale]} ALT 未填写`);
      else if (!entry.caption) issues.push(`${localeLabels[locale]} Caption 未填写`);
      if (issues.length >= 3) break;
    }
    return issues;
  }, [drafts, locales]);

  useEffect(() => {
    setUnsavedChangesSource(dirtySource, hasDirty);
    return () => setUnsavedChangesSource(dirtySource, false);
  }, [dirtySource, hasDirty, setUnsavedChangesSource]);

  function hasLegacyFallback(locale: Locale) {
    const entry = draftEntryForLocale(drafts, locale);
    const libraryEntry = mediaSeoEntryForLocale(fallbackLocalizedSeo, locale);
    return fields.some((field) => !entry[field] && Boolean(libraryEntry[field] || legacyValues?.[field]?.trim()));
  }

  function updateField(locale: Locale, field: MediaSeoField, value: string) {
    setDrafts((current) => ({
      ...current,
      [locale]: { ...draftEntryForLocale(current, locale), [field]: value }
    }));
    setLocaleErrors((current) => ({ ...current, [locale]: { ...current[locale], [field]: undefined } }));
  }

  function showSaveFailure(result: { error: string; localeErrors?: Partial<Record<Locale, MediaSeoLocaleErrors>> }) {
    if (result.localeErrors && Object.keys(result.localeErrors).length) {
      setLocaleErrors(result.localeErrors);
      const firstLocale = locales.find((locale) => Boolean(result.localeErrors?.[locale]));
      if (firstLocale) {
        setActiveLocale(firstLocale);
        const firstField = fields.find((field) => Boolean(result.localeErrors?.[firstLocale]?.[field]));
        if (firstField) window.setTimeout(() => document.getElementById(`media-seo-${id}-${firstLocale}-${firstField}`)?.focus(), 0);
      }
      setFeedback({ id: Date.now(), type: "error", message: "图片 SEO 保存失败，请检查标红字段。" });
      return;
    }
    setFeedback({ id: Date.now(), type: "error", message: result.error === "not_found" ? "图片不存在或不属于当前产品。" : "图片 SEO 保存失败，请稍后重试。" });
  }

  async function saveEntries(nextDrafts: MediaLocalizedSeo, localesToSave: Locale[], usedAiTranslation: boolean, successMessage: string) {
    const uniqueLocales = Array.from(new Set(localesToSave));
    if (!uniqueLocales.length) {
      setFeedback({ id: Date.now(), type: "success", message: "没有需要保存的图片 SEO 修改。" });
      return false;
    }
    const entries = entriesForLocales(nextDrafts, uniqueLocales);
    const formData = new FormData();
    formData.set("id", id);
    formData.set("productId", productId);
    formData.set("source", source);
    formData.set("entries", JSON.stringify(entries));
    if (showRecommendedFileName) formData.set("recommendedFileName", fileName);
    formData.set("usedAiTranslation", String(usedAiTranslation));
    try {
      const result = await updateAllLocalizedMediaSeoMetadata(formData);
      if (!result.ok) {
        showSaveFailure(result);
        return false;
      }
      setDrafts((current) => mergeMediaLocalizedSeoEntries(current, result.entries));
      setSavedSeo((current) => mergeMediaLocalizedSeoEntries(current, result.entries));
      setFileName(fileName.trim());
      setSavedFileName(fileName.trim());
      setLocaleErrors({});
      setFeedback({ id: Date.now(), type: "success", message: successMessage });
      refreshAuditAfterSave();
      return true;
    } catch {
      setFeedback({ id: Date.now(), type: "error", message: "图片 SEO 保存请求失败，请稍后重试。" });
      return false;
    }
  }

  function saveCurrent() {
    const validation = validateMediaSeoEntry(values);
    if (!validation.valid) {
      setLocaleErrors((current) => ({ ...current, [activeLocale]: validation.errors }));
      setFeedback({ id: Date.now(), type: "error", message: "图片 SEO 保存失败，请检查标红字段。" });
      const firstField = fields.find((field) => Boolean(validation.errors[field]));
      if (firstField) window.setTimeout(() => document.getElementById(`media-seo-${id}-${activeLocale}-${firstField}`)?.focus(), 0);
      return;
    }
    startTransition(async () => {
      const formData = new FormData();
      formData.set("id", id);
      formData.set("productId", productId);
      formData.set("source", source);
      formData.set("locale", activeLocale);
      if (showRecommendedFileName) formData.set("recommendedFileName", fileName);
      for (const field of fields) formData.set(field, values[field]);
      try {
        const result = await updateLocalizedMediaSeoMetadata(formData);
        if (!result.ok) {
          showSaveFailure({ error: result.error, localeErrors: result.error === "validation_failed" ? { [activeLocale]: result.fieldErrors } : undefined });
          return;
        }
        setDrafts((current) => mergeMediaLocalizedSeoEntries(current, { [activeLocale]: result.entry }));
        setSavedSeo((current) => mergeMediaLocalizedSeoEntries(current, { [activeLocale]: result.entry }));
        setFileName(fileName.trim());
        setSavedFileName(fileName.trim());
        setLocaleErrors((current) => ({ ...current, [activeLocale]: undefined }));
        setFeedback({ id: Date.now(), type: "success", message: `${localeLabels[activeLocale]} 图片 SEO 信息已保存。` });
        refreshAuditAfterSave();
      } catch {
        setFeedback({ id: Date.now(), type: "error", message: "图片 SEO 保存请求失败，请稍后重试。" });
      }
    });
  }

  function saveAll() {
    const localesToSave = dirtyLocales.length ? dirtyLocales : fileNameDirty ? [activeLocale] : [];
    startTransition(async () => {
      await saveEntries(drafts, localesToSave, false, `${localesToSave.length} 个语言的图片 SEO 信息已保存。`);
    });
  }

  function openAiPanel() {
    setAiSourceLocale(activeLocale);
    setAiTargetLocales(locales.filter((locale) => locale !== activeLocale));
    setAiSelectedLocales([]);
    setAiDraft(null);
    setAiOpen(true);
  }

  function generateAiDraft() {
    const sourceValues = draftEntryForLocale(drafts, aiSourceLocale);
    if (!sourceValues.alt && !sourceValues.description) {
      setFeedback({ id: Date.now(), type: "error", message: "请先填写至少一种语言的图片 ALT 或 Description。" });
      return;
    }
    if (!aiTargetLocales.length) {
      setFeedback({ id: Date.now(), type: "error", message: "请至少选择一种目标语言。" });
      return;
    }
    startAiTransition(async () => {
      const formData = new FormData();
      formData.set("imageId", id);
      formData.set("sourceLocale", aiSourceLocale);
      formData.set("targetLocales", JSON.stringify(aiTargetLocales));
      for (const field of fields) formData.set(field, sourceValues[field]);
      const result = await generateMediaSeoLocalizationDraft(formData);
      if (!result.ok) {
        setFeedback({ id: Date.now(), type: "error", message: result.error });
        return;
      }
      setAiDraft(result.draft.translations);
      setAiSelectedLocales(result.draft.translations.map((item) => item.locale));
      setFeedback({ id: Date.now(), type: "success", message: "图片 SEO 翻译草稿已生成，请审核后应用。" });
    });
  }

  function mergedAiDrafts() {
    return mergeMediaSeoAiDrafts({
      current: drafts,
      translations: aiDraft ?? [],
      selectedLocales: aiSelectedLocales,
      overwrite: aiMode === "overwrite"
    });
  }

  function applyAiToEditor() {
    if (!aiDraft || !aiSelectedLocales.length) return;
    setDrafts(mergedAiDrafts());
    setAiOpen(false);
    setFeedback({ id: Date.now(), type: "success", message: "AI 翻译已应用到编辑器，尚未保存。" });
  }

  function applyAiAndSave() {
    if (!aiDraft || !aiSelectedLocales.length) return;
    const merged = mergedAiDrafts();
    setDrafts(merged);
    const localesToSave = getDirtyMediaSeoLocales(merged, savedSeo, locales);
    startTransition(async () => {
      const saved = await saveEntries(merged, localesToSave, true, `AI 翻译已应用并保存，共更新 ${localesToSave.length} 个语言。`);
      if (saved) {
        setAiOpen(false);
        setAiDraft(null);
      }
    });
  }

  function handleTabKey(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = index;
    if (event.key === "Home") next = 0;
    else if (event.key === "End") next = locales.length - 1;
    else if (event.key === "ArrowLeft") next = (index - 1 + locales.length) % locales.length;
    else if (event.key === "ArrowRight") next = (index + 1) % locales.length;
    else return;
    event.preventDefault();
    const locale = locales[next];
    setActiveLocale(locale);
    document.getElementById(`media-seo-tab-${id}-${locale}`)?.focus();
  }

  function tabStatus(locale: Locale) {
    if (dirtyLocales.includes(locale)) return { text: "● 未保存", title: "该语言有未保存修改" };
    if (hasLegacyFallback(locale)) return { text: "↩ Fallback", title: "部分字段正在使用媒体库或旧版全局 fallback" };
    const status = mediaSeoLocaleStatus(drafts, locale);
    if (status === "complete") return { text: "✓ 已完整", title: "四个字段均已填写" };
    if (status === "partial") return { text: "! 不完整", title: "部分字段尚未填写" };
    return { text: "○ 未填写", title: "该语言尚未填写" };
  }

  const statusMessage = pending
    ? `正在保存 ${savingCount} 个语言…`
    : dirtyLocales.length
      ? `${dirtyLocales.length} 个语言有未保存修改`
      : fileNameDirty
        ? "Recommended File Name 有未保存修改"
        : "所有图片 SEO 已保存";

  return (
    <section className={`space-y-5 rounded-xl border bg-card ${compact ? "p-3" : "p-5 shadow-sm"}`}>
      {feedback ? <AdminToast key={feedback.id} type={feedback.type} message={feedback.message} /> : null}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className={compact ? "font-semibold" : "text-lg font-semibold"}>多语言图片 SEO</h2>
          <p className="mt-1 text-xs text-muted-foreground">产品专属内容优先于媒体库默认值；可单独保存或一次保存全部语言。</p>
        </div>
        <div className="text-sm sm:text-right">
          <p className="font-medium">覆盖率 {coverage.completed} / {coverage.total}</p>
          <p aria-live="polite" className={hasDirty ? "text-amber-700" : "text-emerald-700"}>{statusMessage}</p>
        </div>
      </div>

      {showRecommendedFileName ? (
        <label className="block space-y-1 text-sm">
          <span className="font-medium">Recommended File Name（全局）</span>
          <input value={fileName} maxLength={1000} onChange={(event) => setFileName(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3" />
        </label>
      ) : null}

      <div role="tablist" aria-label="图片 SEO 语言" className="flex max-w-full gap-2 overflow-x-auto pb-1">
        {locales.map((locale, index) => {
          const status = tabStatus(locale);
          return (
            <button
              id={`media-seo-tab-${id}-${locale}`}
              key={locale}
              type="button"
              role="tab"
              title={status.title}
              aria-selected={activeLocale === locale}
              aria-controls={`media-seo-panel-${id}`}
              tabIndex={activeLocale === locale ? 0 : -1}
              onKeyDown={(event) => handleTabKey(event, index)}
              onClick={() => setActiveLocale(locale)}
              className={`shrink-0 rounded-md border px-3 py-2 text-sm ${activeLocale === locale ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted"}`}
            >
              <span>{localeLabels[locale]}</span>
              <span className="ms-2 text-xs opacity-80">{status.text}</span>
            </button>
          );
        })}
      </div>

      <div id={`media-seo-panel-${id}`} role="tabpanel" aria-labelledby={`media-seo-tab-${id}-${activeLocale}`} dir={activeLocale === "ar" ? "rtl" : "ltr"} className="grid gap-4 sm:grid-cols-2">
        {hasLegacyFallback(activeLocale) ? (
          <p className="rounded-md border border-blue-200 bg-blue-50 p-3 text-xs text-blue-800 sm:col-span-2" dir="ltr">当前语言的空字段会逐字段使用媒体库或旧版全局图片 SEO fallback。</p>
        ) : null}
        <MediaSeoFieldInput idPrefix={`${id}-${activeLocale}`} field="alt" label="Alternative Text (ALT)" value={values.alt} error={activeErrors.alt} onChange={(field, value) => updateField(activeLocale, field, value)} help="描述图片中真实可见的产品或场景，避免关键词堆砌。" />
        <MediaSeoFieldInput idPrefix={`${id}-${activeLocale}`} field="title" label="Title" value={values.title} error={activeErrors.title} onChange={(field, value) => updateField(activeLocale, field, value)} help="可选的图片标题，保持简洁。" />
        <MediaSeoFieldInput idPrefix={`${id}-${activeLocale}`} field="caption" label="Caption" value={values.caption} error={activeErrors.caption} onChange={(field, value) => updateField(activeLocale, field, value)} help="非空时会显示在产品图片下方。" multiline />
        <MediaSeoFieldInput idPrefix={`${id}-${activeLocale}`} field="description" label="Description" value={values.description} error={activeErrors.description} onChange={(field, value) => updateField(activeLocale, field, value)} help="用于后台媒体管理和图片 SEO 说明。" multiline />
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        <Button type="button" variant="outline" disabled={pending || aiPending} onClick={openAiPanel}>{aiPending ? "AI 翻译中..." : "AI 翻译其他语言"}</Button>
        <Button type="button" variant="outline" disabled={(!dirtyLocales.includes(activeLocale) && !fileNameDirty) || pending || aiPending} onClick={saveCurrent}>{pending ? "保存中..." : `保存当前语言（${localeLabels[activeLocale]}）`}</Button>
        <Button type="button" disabled={!hasDirty || pending || aiPending} onClick={saveAll}>{pending ? `正在保存 ${savingCount} 项...` : `保存全部修改${dirtyLocales.length ? `（${dirtyLocales.length}）` : ""}`}</Button>
      </div>

      {aiOpen ? (
        <section className="space-y-4 rounded-lg border border-blue-200 bg-blue-50/40 p-4" aria-labelledby={`media-seo-ai-title-${id}`}>
          <div className="flex items-start justify-between gap-3">
            <div><h3 id={`media-seo-ai-title-${id}`} className="font-semibold">AI 翻译图片 SEO</h3><p className="mt-1 text-xs text-muted-foreground">AI 只翻译现有文本，生成后必须由管理员确认应用或保存。</p></div>
            <Button type="button" size="sm" variant="ghost" onClick={() => { setAiOpen(false); setAiDraft(null); }}>关闭</Button>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="space-y-1 text-sm"><span className="font-medium">源语言</span><select value={aiSourceLocale} onChange={(event) => { const locale = event.target.value as Locale; setAiSourceLocale(locale); setAiTargetLocales(locales.filter((item) => item !== locale)); setAiDraft(null); }} className="h-10 w-full rounded-md border bg-background px-3">{locales.map((locale) => <option key={locale} value={locale}>{localeLabels[locale]}</option>)}</select></label>
            <fieldset className="space-y-2 text-sm"><legend className="font-medium">翻译模式</legend><label className="me-4 inline-flex items-center gap-2"><input type="radio" checked={aiMode === "fill"} onChange={() => setAiMode("fill")} />仅填充空字段</label><label className="inline-flex items-center gap-2"><input type="radio" checked={aiMode === "overwrite"} onChange={() => setAiMode("overwrite")} />覆盖已有内容</label>{aiMode === "overwrite" ? <p className="text-xs text-amber-700">覆盖模式可能替换人工编辑内容，请仔细审核预览。</p> : null}</fieldset>
          </div>
          {!aiDraft ? (
            <>
              <fieldset className="space-y-2"><legend className="text-sm font-medium">目标语言</legend><div className="flex flex-wrap gap-3">{locales.filter((locale) => locale !== aiSourceLocale).map((locale) => <label key={locale} className="inline-flex items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm"><input type="checkbox" checked={aiTargetLocales.includes(locale)} onChange={(event) => setAiTargetLocales((current) => event.target.checked ? [...current, locale] : current.filter((item) => item !== locale))} />{localeLabels[locale]}</label>)}</div></fieldset>
              <Button type="button" disabled={aiPending || !aiTargetLocales.length} onClick={generateAiDraft}>{aiPending ? "正在生成翻译..." : "生成多语言预览"}</Button>
            </>
          ) : (
            <>
              <div className="space-y-2">{aiDraft.map((item) => {
                const selected = aiSelectedLocales.includes(item.locale);
                const existing = draftEntryForLocale(drafts, item.locale);
                return <details key={item.locale} className="rounded-md border bg-background" open><summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 font-medium"><input type="checkbox" checked={selected} onClick={(event) => event.stopPropagation()} onChange={(event) => setAiSelectedLocales((current) => event.target.checked ? [...current, item.locale] : current.filter((locale) => locale !== item.locale))} />{localeLabels[item.locale]}<span className="ms-auto text-xs text-muted-foreground">{selected ? "将应用" : "已取消"}</span></summary><div className="grid gap-3 border-t p-3 sm:grid-cols-2" dir={item.locale === "ar" ? "rtl" : "ltr"}>{fields.map((field) => <label key={field} className={`space-y-1 text-xs ${field === "caption" || field === "description" ? "sm:col-span-2" : ""}`}><span className="font-medium">{field}{aiMode === "fill" && existing[field] ? "（保留现有内容）" : ""}</span>{field === "caption" || field === "description" ? <textarea rows={2} value={item.seo[field]} onChange={(event) => setAiDraft((current) => current?.map((draft) => draft.locale === item.locale ? { ...draft, seo: { ...draft.seo, [field]: event.target.value } } : draft) ?? null)} className="w-full rounded-md border px-2 py-1" /> : <input value={item.seo[field]} onChange={(event) => setAiDraft((current) => current?.map((draft) => draft.locale === item.locale ? { ...draft, seo: { ...draft.seo, [field]: event.target.value } } : draft) ?? null)} className="h-9 w-full rounded-md border px-2" />}</label>)}</div></details>;
              })}</div>
              <div className="grid gap-2 sm:grid-cols-3"><Button type="button" variant="ghost" onClick={() => { setAiOpen(false); setAiDraft(null); }}>取消</Button><Button type="button" variant="outline" disabled={!aiSelectedLocales.length || pending} onClick={applyAiToEditor}>仅应用到编辑器</Button><Button type="button" disabled={!aiSelectedLocales.length || pending} onClick={applyAiAndSave}>{pending ? "保存中..." : "应用并保存全部语言"}</Button></div>
            </>
          )}
        </section>
      ) : null}

      <details className="rounded-md border bg-muted/10">
        <summary className="cursor-pointer px-3 py-2 text-sm font-medium">图片 SEO 完整度摘要</summary>
        <div className="space-y-3 border-t p-3 text-sm"><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{fields.map((field) => <p key={field}><span className="font-medium">{field === "alt" ? "ALT" : field[0].toUpperCase() + field.slice(1)}：</span>{coverage.counts[field]} / {locales.length}</p>)}</div>{summaryIssues.length ? <ul className="list-disc space-y-1 ps-5 text-muted-foreground">{summaryIssues.map((issue) => <li key={issue}>{issue}</li>)}</ul> : <p className="text-emerald-700">所有启用语言的图片 SEO 字段均已填写。</p>}<a href={returnContext || `/admin/media/seo-audit?locale=${activeLocale}`} className="inline-flex text-primary hover:underline">展开详细检查</a></div>
      </details>
    </section>
  );
}

function MediaSeoFieldInput({ idPrefix, field, label, value, error, help, multiline = false, onChange }: { idPrefix: string; field: MediaSeoField; label: string; value: string; error?: string; help: string; multiline?: boolean; onChange: (field: MediaSeoField, value: string) => void }) {
  const inputId = `media-seo-${idPrefix}-${field}`;
  const errorId = `media-seo-${idPrefix}-${field}-error`;
  const helpId = `media-seo-${idPrefix}-${field}-help`;
  const describedBy = error ? `${helpId} ${errorId}` : helpId;
  const className = `w-full rounded-md border bg-background px-3 py-2 ${error ? "border-destructive" : ""}`;
  return (
    <label className={`space-y-1 text-sm ${multiline ? "sm:col-span-2" : ""}`}>
      <span className="font-medium">{label}</span>
      {multiline
        ? <textarea id={inputId} rows={field === "description" ? 4 : 2} value={value} onChange={(event) => onChange(field, event.target.value)} aria-invalid={Boolean(error)} aria-describedby={describedBy} className={className} />
        : <input id={inputId} value={value} onChange={(event) => onChange(field, event.target.value)} aria-invalid={Boolean(error)} aria-describedby={describedBy} className={`h-10 ${className}`} />}
      <span id={helpId} className="block text-xs text-muted-foreground">{help} {value.trim().length}/{mediaSeoFieldLimits[field]}</span>
      {error ? <span id={errorId} className="block text-xs text-destructive">{error}</span> : null}
    </label>
  );
}
