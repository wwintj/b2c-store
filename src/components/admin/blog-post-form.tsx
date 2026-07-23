"use client";
/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { routing, type Locale } from "@/i18n/routing";
import { saveBlogPost, uploadBlogImage } from "@/lib/admin/blog-actions";
import { Button } from "@/components/ui/button";
import { BlogTagSelector } from "@/components/admin/blog/blog-tag-selector";
import { MarkdownEditor } from "@/components/admin/blog/markdown-editor";
import { BlogAiLocalizationPanel, type BlogAiLocalizationApplyResult, type BlogAiLocaleValue } from "@/components/admin/blog/blog-ai-localization-panel";
import { BlogMultilingualStatusOverview } from "@/components/admin/blog/blog-multilingual-status-overview";
import { BlogPublishChecklistPanel } from "@/components/admin/blog/blog-publish-checklist-panel";
import { BlogSeoQualityPanel } from "@/components/admin/blog/blog-seo-quality-panel";
import { useAdminUnsavedChanges } from "@/components/admin/unsaved-changes-provider";
import { UnsavedStatusIndicator } from "@/components/admin/unsaved-status-indicator";
import type { BlogAiSeoFixApplyPayload, BlogAiSeoFixApplyResult, BlogAiSeoFixTagOption } from "@/components/admin/blog/blog-ai-seo-fix-panel";
import { buildBlogPublicPath } from "@/lib/blog-public-path";
import { buildSeoChecklist, extractBlogHeadings, getContentStats } from "@/lib/blog-editor";
import { getBlogEditorFallbackOrder, getBlogEditorLocaleOrder, normalizeBlogEditorLocale } from "@/lib/blog-settings-types";
import { buildBlogPublishChecklist } from "@/lib/blog-publish-checklist";
import type { BlogLocalizationDraft } from "@/lib/ai/deepseek-blog-localization";

const localeLabels: Record<Locale, string> = { zh: "中文", en: "English", es: "Español", fr: "Français", ru: "Русский", ar: "العربية" };
const disabledLocaleNotice = "该语言当前未启用，前台不会显示此语言内容，也不会进入 sitemap / hreflang / 发布前检查。内容会保留，未来重新启用后仍可使用。";
const aiSeoFixFieldLabels: Record<string, string> = {
  title: "Title",
  slug: "Slug",
  excerpt: "Excerpt",
  seoTitle: "SEO Title",
  focusKeyword: "Focus Keyword",
  metaDescription: "Meta Description",
  ogTitle: "OG Title",
  ogDescription: "OG Description",
  tags: "Tags",
  content: "Image Alt Text"
};

type TranslationValue = {
  locale: string; title: string; slug: string; excerpt: string | null; content: string;
  seoTitle: string | null; focusKeyword: string | null; metaDescription: string | null;
  ogTitle: string | null; ogDescription: string | null; ogImageUrl: string | null;
  updatedAt?: Date | string | null;
};

export type BlogPostFormValue = {
  id?: string; status?: string; categoryId?: string | null; coverImageUrl?: string | null;
  sortOrder?: number; publishedAt?: Date | null; translations?: TranslationValue[];
  tags?: Array<{ tagId: string }>;
};

function datetimeLocalValue(value?: Date | null) {
  if (!value) return "";
  const offset = value.getTimezoneOffset();
  return new Date(value.getTime() - offset * 60_000).toISOString().slice(0, 16);
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return <Button type="submit" disabled={pending} className="w-full">{pending ? "保存中..." : "保存文章"}</Button>;
}

function ContentFields({ locale, value, onProgress, primary = false, disabledLocale = false }: { locale: Locale; value: { title: string; slug: string; excerpt: string; content: string }; onProgress: (locale: Locale, field: "title" | "slug" | "excerpt" | "content", value: string) => void; primary?: boolean; disabledLocale?: boolean }) {
  return <section className="space-y-4 rounded-md border bg-card p-5"><div><h2 className="flex flex-wrap items-center gap-2 text-lg font-semibold"><span>{primary ? `主语言文章内容 · ${localeLabels[locale]}` : `${localeLabels[locale]} 文章内容`}</span>{disabledLocale ? <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">Disabled</span> : null}</h2><p className="mt-1 text-sm text-muted-foreground">标题、摘要与 Markdown 正文。</p></div><label className="space-y-2 text-sm"><span className="font-medium">标题</span><input name={`title_${locale}`} value={value.title} onChange={(event) => onProgress(locale, "title", event.target.value)} className="h-11 w-full rounded-md border bg-background px-3 text-lg" /></label><label className="space-y-2 text-sm"><span className="font-medium">Slug</span><input name={`slug_${locale}`} value={value.slug} onChange={(event) => onProgress(locale, "slug", event.target.value)} placeholder="lowercase-slug" className="h-10 w-full rounded-md border bg-background px-3 font-mono" /><span className="block rounded-md border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">当前正在编辑：{localeLabels[locale]} ({locale})。保存后仅会比较并更新该语言自己的 slug。</span></label><label className="space-y-2 text-sm"><span className="font-medium">摘要</span><textarea name={`excerpt_${locale}`} value={value.excerpt} onChange={(event) => onProgress(locale, "excerpt", event.target.value)} rows={3} className="w-full rounded-md border bg-background px-3 py-2" /></label><div className="space-y-2 text-sm"><span className="font-medium">正文</span><MarkdownEditor name={`content_${locale}`} value={value.content} onChange={(content) => onProgress(locale, "content", content)} /><span className="block text-xs text-muted-foreground">支持标题、列表、引用、链接、图片、行内代码与代码块；正文仍以 Markdown 原文保存。</span></div></section>;
}

type SeoFieldValue = {
  seoTitle: string;
  focusKeyword: string;
  metaDescription: string;
  ogTitle: string;
  ogDescription: string;
  ogImageUrl: string;
};

function ogImageFallbackMessage(manualOgImageUrl: string, coverImageUrl: string, defaultOgImage: string) {
  if (manualOgImageUrl.trim()) return "当前 OG Image：自定义 URL。";
  if (coverImageUrl.trim()) return "未指定 OG Image URL，将自动使用文章封面图。";
  if (defaultOgImage.trim()) return "未指定 OG Image URL，且当前文章没有封面图，将使用站点默认分享图。";
  return "未指定 OG Image URL，且没有可用封面图或默认分享图。";
}

function SeoFields({ locale, value, coverImageUrl, defaultOgImage, onSeoProgress }: { locale: Locale; value: SeoFieldValue; coverImageUrl: string; defaultOgImage: string; onSeoProgress: (locale: Locale, field: keyof SeoFieldValue, value: string) => void }) {
  const ogImagePreview = value.ogImageUrl.trim() || coverImageUrl.trim() || defaultOgImage.trim();
  return <section className="space-y-4 rounded-md border bg-card p-5"><div><h2 className="text-lg font-semibold">SEO 设置</h2><p className="mt-1 text-sm text-muted-foreground">SEO 缺失仅作提示，不阻止保存或发布。</p></div><div className="grid gap-4 md:grid-cols-2"><label className="space-y-2 text-sm"><span className="font-medium">SEO Title</span><input name={`seoTitle_${locale}`} value={value.seoTitle} onChange={(event) => onSeoProgress(locale, "seoTitle", event.target.value)} className="h-10 w-full rounded-md border bg-background px-3" /></label><label className="space-y-2 text-sm"><span className="font-medium">Focus Keyword</span><input name={`focusKeyword_${locale}`} value={value.focusKeyword} onChange={(event) => onSeoProgress(locale, "focusKeyword", event.target.value)} className="h-10 w-full rounded-md border bg-background px-3" /></label><label className="space-y-2 text-sm md:col-span-2"><span className="font-medium">Meta Description</span><textarea name={`metaDescription_${locale}`} value={value.metaDescription} onChange={(event) => onSeoProgress(locale, "metaDescription", event.target.value)} rows={3} className="w-full rounded-md border bg-background px-3 py-2" /><span className="block text-xs text-muted-foreground">建议 120–160 字符。</span></label><label className="space-y-2 text-sm"><span className="font-medium">OG Title</span><input name={`ogTitle_${locale}`} value={value.ogTitle} onChange={(event) => onSeoProgress(locale, "ogTitle", event.target.value)} className="h-10 w-full rounded-md border bg-background px-3" /></label><label className="space-y-2 text-sm"><span className="font-medium">OG Image URL</span><input name={`ogImageUrl_${locale}`} value={value.ogImageUrl} onChange={(event) => onSeoProgress(locale, "ogImageUrl", event.target.value)} className="h-10 w-full rounded-md border bg-background px-3" /><span className="block rounded-md border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">{ogImageFallbackMessage(value.ogImageUrl, coverImageUrl, defaultOgImage)}{ogImagePreview ? <code className="mt-1 block break-all">{ogImagePreview}</code> : null}</span></label><label className="space-y-2 text-sm md:col-span-2"><span className="font-medium">OG Description</span><textarea name={`ogDescription_${locale}`} value={value.ogDescription} onChange={(event) => onSeoProgress(locale, "ogDescription", event.target.value)} rows={3} className="w-full rounded-md border bg-background px-3 py-2" /></label></div></section>;
}

export function BlogPostForm({ post, categories, tags, defaultCoverImage = "", defaultEditorLocale = "zh", enabledLocales, defaultOgImage = "", initialDirty = false, initialSaveStatus = "idle", indexNow = { enabled: false, keyConfigured: false }, seoLifecycleStatus }: { post?: BlogPostFormValue; categories: Array<{ id: string; name: string }>; tags: Array<{ id: string; name: string }>; defaultCoverImage?: string; defaultEditorLocale?: Locale; enabledLocales?: Locale[]; defaultOgImage?: string; initialDirty?: boolean; initialSaveStatus?: "idle" | "saved" | "error"; indexNow?: { enabled: boolean; keyConfigured: boolean }; seoLifecycleStatus?: string }) {
  const primaryLocale = normalizeBlogEditorLocale(defaultEditorLocale);
  const activeEnabledLocales = useMemo(() => enabledLocales?.length ? enabledLocales : [...routing.locales], [enabledLocales]);
  const enabledLocaleSet = useMemo(() => new Set(activeEnabledLocales), [activeEnabledLocales]);
  const localeOrder = getBlogEditorLocaleOrder(primaryLocale);
  const secondaryLocales = localeOrder.slice(1);
  const values = useMemo(() => new Map(post?.translations?.map((item) => [item.locale, item])), [post?.translations]);
  const translationUpdatedAt = useMemo(() => Object.fromEntries(routing.locales.map((locale) => [locale, values.get(locale)?.updatedAt ?? null])) as Partial<Record<Locale, Date | string | null>>, [values]);
  const [activeLocale, setActiveLocale] = useState<Locale>(primaryLocale);
  const [multilingualOpen, setMultilingualOpen] = useState(false);
  const [status, setStatus] = useState(post?.status || "draft");
  const [coverImageUrl, setCoverImageUrl] = useState(post?.coverImageUrl || defaultCoverImage);
  const [availableTags, setAvailableTags] = useState(tags);
  const [selectedTagIds, setSelectedTagIds] = useState(() => post?.tags?.map((item) => item.tagId) || []);
  const [selectedTagNames, setSelectedTagNames] = useState(() => tags.filter((tag) => post?.tags?.some((item) => item.tagId === tag.id)).map((tag) => tag.name));
  const [uploading, startUpload] = useTransition();
  const [uploadMessage, setUploadMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saved" | "error">(initialSaveStatus);
  const { hasUnsavedChanges, setHasUnsavedChanges } = useAdminUnsavedChanges();
  const markDirty = useCallback(() => { setIsSaving(false); setSaveStatus("idle"); setHasUnsavedChanges(true); }, [setHasUnsavedChanges]);
  const [progress, setProgress] = useState<Record<Locale, { title: string; slug: string; excerpt: string; content: string }>>(() => Object.fromEntries(routing.locales.map((locale) => [locale, { title: values.get(locale)?.title || "", slug: values.get(locale)?.slug || "", excerpt: values.get(locale)?.excerpt || "", content: values.get(locale)?.content || "" }])) as Record<Locale, { title: string; slug: string; excerpt: string; content: string }>);
  const [seoValues, setSeoValues] = useState<Record<Locale, SeoFieldValue>>(() => Object.fromEntries(routing.locales.map((locale) => {
    const value = values.get(locale);
    return [locale, {
      seoTitle: value?.seoTitle || "",
      focusKeyword: value?.focusKeyword || "",
      metaDescription: value?.metaDescription || "",
      ogTitle: value?.ogTitle || "",
      ogDescription: value?.ogDescription || "",
      ogImageUrl: value?.ogImageUrl || ""
    }];
  })) as Record<Locale, SeoFieldValue>);
  const completed = localeOrder.filter((locale) => progress[locale]?.title && progress[locale]?.content);
  const enabledCompleted = localeOrder.filter((locale) => enabledLocaleSet.has(locale) && progress[locale]?.title && progress[locale]?.content);
  const activeLocaleDisabled = !enabledLocaleSet.has(activeLocale);
  const previewSlug = getBlogEditorFallbackOrder(primaryLocale).map((locale) => progress[locale].slug).find(Boolean) || post?.translations?.[0]?.slug;
  const contentStats = getContentStats(progress[primaryLocale].content, primaryLocale);
  const headings = extractBlogHeadings(progress[primaryLocale].content);
  const seoChecklist = buildSeoChecklist({ ...progress[primaryLocale], ...seoValues[primaryLocale] });
  const aiLocaleValues = useMemo(() => Object.fromEntries(routing.locales.map((locale) => [locale, {
    ...progress[locale],
    seoTitle: seoValues[locale].seoTitle,
    focusKeyword: seoValues[locale].focusKeyword,
    metaDescription: seoValues[locale].metaDescription,
    ogTitle: seoValues[locale].ogTitle,
    ogDescription: seoValues[locale].ogDescription,
    tags: selectedTagNames
  }])) as Record<Locale, BlogAiLocaleValue>, [progress, seoValues, selectedTagNames]);
  const seoQualityValues = useMemo(() => Object.fromEntries(routing.locales.map((locale) => [locale, {
    title: progress[locale].title,
    slug: progress[locale].slug,
    excerpt: progress[locale].excerpt,
    content: progress[locale].content,
    seoTitle: seoValues[locale].seoTitle,
    focusKeyword: seoValues[locale].focusKeyword,
    metaDescription: seoValues[locale].metaDescription,
    ogImageUrl: seoValues[locale].ogImageUrl,
    coverImageUrl,
    defaultOgImage,
    ogTitle: seoValues[locale].ogTitle,
    ogDescription: seoValues[locale].ogDescription,
    tags: selectedTagNames
  }])) as Record<Locale, {
    title: string;
    slug: string;
    excerpt: string;
    content: string;
    seoTitle: string;
    focusKeyword: string;
    metaDescription: string;
    ogImageUrl: string;
    coverImageUrl: string;
    defaultOgImage: string;
    ogTitle: string;
    ogDescription: string;
    tags: string[];
  }>, [coverImageUrl, defaultOgImage, progress, seoValues, selectedTagNames]);
  const publishChecklist = useMemo(() => buildBlogPublishChecklist({
    activeLocale,
    localeValues: seoQualityValues,
    enabledLocales: activeEnabledLocales,
    status,
    coverImageUrl,
    selectedTagNames,
    hasUnsavedChanges,
    isSaving,
    saveStatus,
    indexNow
  }), [activeEnabledLocales, activeLocale, coverImageUrl, hasUnsavedChanges, indexNow, isSaving, saveStatus, selectedTagNames, seoQualityValues, status]);
  useEffect(() => {
    if (initialDirty) setHasUnsavedChanges(true);
  }, [initialDirty, setHasUnsavedChanges]);

  const handleSelectedTagNamesChange = useCallback((names: string[]) => setSelectedTagNames(names), []);
  const handleSelectedTagIdsChange = useCallback((ids: string[]) => { markDirty(); setSelectedTagIds(ids); }, [markDirty]);

  function updateProgress(locale: Locale, field: "title" | "slug" | "excerpt" | "content", value: string) { markDirty(); setProgress((current) => ({ ...current, [locale]: { ...current[locale], [field]: value } })); }
  function updateSeoProgress(locale: Locale, field: keyof SeoFieldValue, value: string) { markDirty(); setSeoValues((current) => ({ ...current, [locale]: { ...current[locale], [field]: value } })); }
  function selectLocale(locale: Locale) {
    setActiveLocale(locale);
    setMultilingualOpen(secondaryLocales.includes(locale));
  }
  function applyAiDraft(locale: Locale, draft: BlogLocalizationDraft): BlogAiLocalizationApplyResult {
    markDirty();
    setProgress((current) => ({
      ...current,
      [locale]: {
        ...current[locale],
        title: draft.title,
        slug: draft.slug,
        excerpt: draft.excerpt,
        content: draft.content
      }
    }));
    setSeoValues((current) => ({
      ...current,
      [locale]: {
        ...current[locale],
        seoTitle: draft.seoTitle,
        focusKeyword: draft.focusKeyword,
        metaDescription: draft.metaDescription,
        ogTitle: draft.ogTitle,
        ogDescription: draft.ogDescription
      }
    }));
    const existingTagMap = new Map(availableTags.map((tag) => [tag.name.trim().toLocaleLowerCase(), tag]));
    const draftTagNames = Array.from(new Set(draft.tags.map((tag) => tag.trim()).filter(Boolean)));
    const matchedTags = draftTagNames.flatMap((name) => {
      const tag = existingTagMap.get(name.toLocaleLowerCase());
      return tag ? [tag] : [];
    });
    const missingTagNames = draftTagNames.filter((name) => !existingTagMap.has(name.toLocaleLowerCase()));
    if (matchedTags.length) {
      setSelectedTagIds((current) => Array.from(new Set([...current, ...matchedTags.map((tag) => tag.id)])));
      setSelectedTagNames((current) => Array.from(new Set([...current, ...matchedTags.map((tag) => tag.name)])));
    }
    if (secondaryLocales.includes(locale)) selectLocale(locale);
    return {
      appliedTagNames: matchedTags.map((tag) => tag.name),
      missingTagNames
    };
  }
  function applyAiSeoFix(locale: Locale, payload: BlogAiSeoFixApplyPayload): BlogAiSeoFixApplyResult {
    markDirty();
    const updates = payload.fieldUpdates;
    const appliedFields: string[] = [];
    const skippedFields: string[] = [];
    const currentProgress = progress[locale];
    const nextProgress = { ...currentProgress };
    (["title", "slug", "excerpt"] as const).forEach((field) => {
      const value = updates[field]?.trim();
      if (!value) return;
      if (value === currentProgress[field]) {
        skippedFields.push(`${aiSeoFixFieldLabels[field]}（无变化）`);
        return;
      }
      nextProgress[field] = value;
      appliedFields.push(aiSeoFixFieldLabels[field]);
    });
    if (payload.content && payload.content !== currentProgress.content) {
      nextProgress.content = payload.content;
      appliedFields.push(aiSeoFixFieldLabels.content);
    } else if (payload.content) {
      skippedFields.push(`${aiSeoFixFieldLabels.content}（无变化）`);
    }
    if (JSON.stringify(nextProgress) !== JSON.stringify(currentProgress)) {
      setProgress((current) => ({ ...current, [locale]: nextProgress }));
    }

    const currentSeo = seoValues[locale];
    const nextSeo = { ...currentSeo };
    (["seoTitle", "focusKeyword", "metaDescription", "ogTitle", "ogDescription"] as const).forEach((field) => {
      const value = updates[field]?.trim();
      if (!value) return;
      if (value === currentSeo[field]) {
        skippedFields.push(`${aiSeoFixFieldLabels[field]}（无变化）`);
        return;
      }
      nextSeo[field] = value;
      appliedFields.push(aiSeoFixFieldLabels[field]);
    });
    if (JSON.stringify(nextSeo) !== JSON.stringify(currentSeo)) {
      setSeoValues((current) => ({ ...current, [locale]: nextSeo }));
    }
    if (updates.tags?.length) {
      const normalizedExistingNames = new Set(selectedTagNames.map((name) => name.trim().toLocaleLowerCase()).filter(Boolean));
      const normalizedSeenNames = new Set(normalizedExistingNames);
      const cleanedAiTagNames = updates.tags.map((name) => name.trim()).filter(Boolean).filter((name) => {
        const key = name.toLocaleLowerCase();
        if (normalizedSeenNames.has(key)) return false;
        normalizedSeenNames.add(key);
        return true;
      });
      const matchedTagIds = cleanedAiTagNames.flatMap((name) => {
        const matched = availableTags.find((tag) => tag.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase());
        return matched ? [matched.id] : [];
      });
      const nextIds = Array.from(new Set([...selectedTagIds, ...matchedTagIds])).slice(0, 10);
      const nextNames = availableTags.filter((tag) => nextIds.includes(tag.id)).map((tag) => tag.name);
      const currentKey = selectedTagNames.map((name) => name.toLocaleLowerCase()).sort().join("|");
      const nextKey = nextNames.map((name) => name.toLocaleLowerCase()).sort().join("|");
      if (matchedTagIds.length && nextKey !== currentKey) {
        setSelectedTagIds(nextIds);
        setSelectedTagNames(nextNames);
        appliedFields.push(aiSeoFixFieldLabels.tags);
      }
      const unmatchedNames = cleanedAiTagNames.filter((name) => !availableTags.some((tag) => tag.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase()));
      if (unmatchedNames.length) {
        skippedFields.push(`Tags 需先创建：${unmatchedNames.join("、")}`);
      } else if (!matchedTagIds.length) {
        skippedFields.push("Tags（无变化）");
      }
    }
    if (secondaryLocales.includes(locale)) selectLocale(locale);
    return {
      appliedFields: Array.from(new Set(appliedFields)),
      skippedFields: Array.from(new Set(skippedFields)),
      missingTags: updates.tags?.filter((name) => !availableTags.some((tag) => tag.name.trim().toLocaleLowerCase() === name.trim().toLocaleLowerCase())).map((name) => name.trim()).filter(Boolean).slice(0, 10) || []
    };
  }
  function applyCreatedAiSeoFixTags(createdTags: BlogAiSeoFixTagOption[]): BlogAiSeoFixApplyResult {
    markDirty();
    if (!createdTags.length) {
      return { appliedFields: [], skippedFields: ["没有创建新的 Tags。"] };
    }

    const mergedTags = [...availableTags];
    for (const tag of createdTags) {
      if (!mergedTags.some((item) => item.id === tag.id || item.name.trim().toLocaleLowerCase() === tag.name.trim().toLocaleLowerCase())) {
        mergedTags.push(tag);
      }
    }
    setAvailableTags(mergedTags);

    const nextIds = Array.from(new Set([...selectedTagIds, ...createdTags.map((tag) => tag.id)])).slice(0, 10);
    const notAppliedTags = createdTags.filter((tag) => !nextIds.includes(tag.id)).map((tag) => `${tag.name}（tag 数量上限）`);
    const nextNames = mergedTags.filter((tag) => nextIds.includes(tag.id)).map((tag) => tag.name);
    const currentKey = selectedTagNames.map((name) => name.toLocaleLowerCase()).sort().join("|");
    const nextKey = nextNames.map((name) => name.toLocaleLowerCase()).sort().join("|");

    if (nextKey !== currentKey) {
      setSelectedTagIds(nextIds);
      setSelectedTagNames(nextNames);
      return {
        appliedFields: ["Tags"],
        skippedFields: [],
        createdTags: createdTags.filter((tag) => nextIds.includes(tag.id)).map((tag) => tag.name),
        notAppliedTags
      };
    }

    return {
      appliedFields: [],
      skippedFields: ["Tags（无变化）"],
      createdTags: createdTags.map((tag) => tag.name),
      notAppliedTags
    };
  }
  function uploadCover(file: File | undefined) { if (!file) return; const data = new FormData(); data.set("image", file); setUploadMessage(""); startUpload(async () => { const result = await uploadBlogImage(data); if (result.ok && result.url) { markDirty(); setCoverImageUrl(result.url); } setUploadMessage(result.message); }); }

  return <form action={saveBlogPost} onChange={markDirty} onSubmit={() => { setIsSaving(true); setHasUnsavedChanges(false); }} className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px] 2xl:grid-cols-[minmax(0,1fr)_400px] xl:items-start">{post?.id ? <input type="hidden" name="id" value={post.id} /> : null}
    <div className="min-w-0 space-y-6">
      <ContentFields locale={primaryLocale} value={progress[primaryLocale]} onProgress={updateProgress} primary disabledLocale={!enabledLocaleSet.has(primaryLocale)} />
      <SeoFields locale={primaryLocale} value={seoValues[primaryLocale]} coverImageUrl={coverImageUrl} defaultOgImage={defaultOgImage} onSeoProgress={updateSeoProgress} />
      {activeLocaleDisabled ? <div className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"><p className="font-semibold">当前编辑语言已禁用</p><p className="mt-1">{disabledLocaleNotice}</p></div> : null}
      <BlogAiLocalizationPanel postId={post?.id} defaultSourceLocale={primaryLocale} defaultTargetLocale={activeEnabledLocales.find((locale) => locale !== primaryLocale) || secondaryLocales[0] || primaryLocale} enabledLocales={activeEnabledLocales} localeValues={aiLocaleValues} onApply={applyAiDraft} />
      <details className="rounded-md border bg-card" open={multilingualOpen} onToggle={(event) => setMultilingualOpen(event.currentTarget.open)}><summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-lg font-semibold"><span>多语言内容</span><span className="text-sm font-normal text-muted-foreground">{enabledCompleted.length}/{activeEnabledLocales.length} 启用语言已完成</span></summary><div className="border-t p-4"><div className="mb-5 flex gap-1 overflow-x-auto pb-1">{secondaryLocales.map((locale) => {
        const disabled = !enabledLocaleSet.has(locale);
        return <button key={locale} type="button" onClick={() => selectLocale(locale)} className={[
          "flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md px-3 py-2 text-sm",
          activeLocale === locale ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"
        ].join(" ")}><span>{localeLabels[locale]} {completed.includes(locale) ? "✓" : "-"}</span>{disabled ? <span className={activeLocale === locale ? "rounded-full bg-primary-foreground/20 px-2 py-0.5 text-[11px] font-semibold text-primary-foreground" : "rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground"}>Disabled</span> : null}</button>;
      })}</div>{secondaryLocales.map((locale) => <div key={locale} className={activeLocale === locale ? "space-y-6" : "hidden"}><ContentFields locale={locale} value={progress[locale]} onProgress={updateProgress} disabledLocale={!enabledLocaleSet.has(locale)} /><SeoFields locale={locale} value={seoValues[locale]} coverImageUrl={coverImageUrl} defaultOgImage={defaultOgImage} onSeoProgress={updateSeoProgress} /></div>)}</div></details>
    </div>
    <aside className="min-w-0 space-y-5 xl:sticky xl:top-6 xl:max-h-[calc(100vh-3rem)] xl:overflow-y-auto xl:overscroll-contain xl:pr-1">
      <section className="space-y-4 rounded-md border bg-card p-5"><h2 className="text-lg font-semibold">发布设置</h2><UnsavedStatusIndicator isDirty={hasUnsavedChanges} isSaving={isSaving} saveStatus={saveStatus} />{seoLifecycleStatus ? <div className="rounded-md border bg-muted/30 px-3 py-2 text-sm"><span className="font-medium">SEO URL 状态：</span>{seoLifecycleStatus}</div> : null}<label className="space-y-2 text-sm"><span className="font-medium">状态</span><select name="status" value={status} onChange={(event) => setStatus(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3"><option value="draft">草稿</option><option value="published">已发布</option><option value="noindex_archived">Noindex 归档</option></select></label><label className="space-y-2 text-sm"><span className="font-medium">分类</span><select name="categoryId" defaultValue={post?.categoryId || ""} className="h-10 w-full rounded-md border bg-background px-3"><option value="">未分类</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label><label className="space-y-2 text-sm"><span className="font-medium">发布时间</span><input type="datetime-local" name="publishedAt" defaultValue={datetimeLocalValue(post?.publishedAt)} className="h-10 w-full rounded-md border bg-background px-3" /></label><label className="space-y-2 text-sm"><span className="font-medium">排序</span><input type="number" name="sortOrder" defaultValue={post?.sortOrder ?? 0} className="h-10 w-full rounded-md border bg-background px-3" /></label></section>
      <BlogPublishChecklistPanel checklist={publishChecklist} />
      <BlogMultilingualStatusOverview value={seoQualityValues} enabledLocales={activeEnabledLocales} activeLocale={activeLocale} sourceLocale={primaryLocale} translationUpdatedAt={translationUpdatedAt} published={status === "published"} onLocaleSelect={selectLocale} />
      <BlogSeoQualityPanel postId={post?.id} localeValues={seoQualityValues} defaultLocale={primaryLocale} selectedLocale={activeLocale} enabledLocales={activeEnabledLocales} onSelectedLocaleChange={selectLocale} onApplyAiSeoFix={applyAiSeoFix} onApplyCreatedAiSeoFixTags={applyCreatedAiSeoFixTags} />
      <section className="space-y-3 rounded-md border bg-card p-5"><div><h2 className="font-semibold">标签</h2><p className="mt-1 text-xs text-muted-foreground">搜索现有标签，或直接建立并选取新标签。</p></div><BlogTagSelector tags={availableTags} selectedTagIds={selectedTagIds} defaultEditorLocale={primaryLocale} onSelectedTagIdsChange={handleSelectedTagIdsChange} onSelectedTagNamesChange={handleSelectedTagNamesChange} /></section>
      <section className="space-y-3 rounded-md border bg-card p-5"><h2 className="font-semibold">封面图</h2><input name="coverImageUrl" value={coverImageUrl} onChange={(event) => setCoverImageUrl(event.target.value)} placeholder="封面图 URL" className="h-10 w-full rounded-md border bg-background px-3" /><input type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" disabled={uploading} onChange={(event) => uploadCover(event.target.files?.[0])} className="block w-full text-sm" />{uploadMessage ? <p className="rounded-md border bg-muted/30 px-3 py-2 text-sm">{uploadMessage}</p> : null}{coverImageUrl ? <img src={coverImageUrl} alt="文章封面预览" className="h-36 w-full rounded-md border object-cover" /> : null}</section>
      <section className="space-y-3 rounded-md border bg-card p-5"><h2 className="font-semibold">内容状态</h2><p className="text-sm">启用语言完成度：<strong>{enabledCompleted.length}/{activeEnabledLocales.length}</strong></p><div className="flex flex-wrap gap-2 text-xs">{localeOrder.map((locale) => {
        const disabled = !enabledLocaleSet.has(locale);
        return <span key={locale} className={disabled ? "rounded-full bg-slate-100 px-2 py-1 text-slate-600" : completed.includes(locale) ? "rounded-full bg-emerald-100 px-2 py-1 text-emerald-700" : "rounded-full bg-muted px-2 py-1 text-muted-foreground"}>{locale} {disabled ? "Disabled" : completed.includes(locale) ? "✓" : "-"}</span>;
      })}</div><dl className="grid grid-cols-2 gap-3 border-t pt-3 text-sm"><div><dt className="text-muted-foreground">{contentStats.countLabel}（{localeLabels[primaryLocale]}）</dt><dd className="mt-1 text-lg font-semibold">{contentStats.count}</dd></div><div><dt className="text-muted-foreground">预计阅读时间</dt><dd className="mt-1 text-lg font-semibold">{contentStats.minutes} 分钟</dd></div></dl></section>
      <details className="rounded-md border bg-card p-5" open><summary className="cursor-pointer font-semibold">文章目录</summary><div className="mt-3 border-t pt-3">{headings.length ? <ol className="space-y-2 text-sm">{headings.map((heading, index) => <li key={`${heading.level}-${index}`} className={heading.level === 3 ? "ps-5 text-muted-foreground" : "font-medium"}>{heading.text}</li>)}</ol> : <p className="text-sm text-muted-foreground">暂无目录</p>}</div></details>
      <details className="rounded-md border bg-card p-5"><summary className="cursor-pointer font-semibold">SEO 检查</summary><ul className="mt-3 space-y-2 border-t pt-3 text-sm">{seoChecklist.map((item) => <li key={item.label} className={item.passed === true ? "text-emerald-700" : item.passed === false ? "text-amber-700" : "text-muted-foreground"}><span aria-hidden="true">{item.passed === true ? "✓" : item.passed === false ? "–" : "○"}</span> {item.label}</li>)}</ul><p className="mt-3 text-xs text-muted-foreground">仅作写作提示，不阻止保存或发布。</p></details>
      <section className="space-y-2 rounded-md border bg-card p-5"><SubmitButton />{post?.id && status === "published" && previewSlug ? <Button asChild type="button" variant="outline" className="w-full"><Link href={buildBlogPublicPath(primaryLocale, previewSlug)} target="_blank">查看前台</Link></Button> : <Button type="button" variant="outline" disabled className="w-full">发布后可预览</Button>}</section>
    </aside>
  </form>;
}
