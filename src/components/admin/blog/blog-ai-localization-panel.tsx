"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { routing, type Locale } from "@/i18n/routing";
import { generateBlogLocalizationDraft } from "@/lib/admin/blog-ai-localization-actions";
import type { BlogLocalizationDraft, MarkdownQualityWarning } from "@/lib/ai/deepseek-blog-localization";
import { Button } from "@/components/ui/button";

const localeLabels: Record<Locale, string> = {
  zh: "中文",
  en: "English",
  es: "Español",
  fr: "Français",
  ru: "Русский",
  ar: "العربية"
};

const MAX_BULK_SOURCE_CONTENT_LENGTH = 20_000;

export type BlogAiLocaleValue = {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  seoTitle: string;
  focusKeyword: string;
  metaDescription: string;
  ogTitle: string;
  ogDescription: string;
  tags?: string[];
};

export type BlogAiLocalizationApplyResult = {
  appliedTagNames: string[];
  missingTagNames: string[];
};

type BulkLocalizationStatus = "waiting" | "generating" | "applied" | "failed" | "skipped";

type BulkLocalizationState = {
  status: BulkLocalizationStatus;
  message?: string;
  missingTagNames?: string[];
  warningCount?: number;
};

type BulkSummary = {
  applied: Array<{ locale: Locale; missingTagNames: string[]; warningCount: number }>;
  failed: Array<{ locale: Locale; message: string }>;
  skipped: Array<{ locale: Locale; reason: string }>;
};

type PreviewDraft = BlogLocalizationDraft & {
  warnings: MarkdownQualityWarning[];
};

function hasTargetContent(value: BlogAiLocaleValue | undefined) {
  if (!value) return false;
  return Boolean(
    value.title.trim() ||
    value.slug.trim() ||
    value.excerpt.trim() ||
    value.content.trim() ||
    value.seoTitle.trim() ||
    value.focusKeyword.trim() ||
    value.metaDescription.trim() ||
    value.ogTitle.trim() ||
    value.ogDescription.trim()
  );
}

function isMissingTranslation(value: BlogAiLocaleValue | undefined) {
  if (!value) return true;
  return !value.title.trim() || !value.content.trim();
}

function joinTags(tags: string[] | undefined) {
  return (tags || []).join(", ");
}

export function BlogAiLocalizationPanel({
  postId,
  defaultSourceLocale,
  defaultTargetLocale,
  enabledLocales,
  localeValues,
  onApply
}: {
  postId?: string;
  defaultSourceLocale: Locale;
  defaultTargetLocale: Locale;
  enabledLocales?: Locale[];
  localeValues: Record<Locale, BlogAiLocaleValue>;
  onApply: (locale: Locale, draft: BlogLocalizationDraft) => BlogAiLocalizationApplyResult | void;
}) {
  const enabledLocaleSet = useMemo(() => new Set(enabledLocales?.length ? enabledLocales : routing.locales), [enabledLocales]);
  const [sourceLocale, setSourceLocale] = useState<Locale>(defaultSourceLocale);
  const [targetLocale, setTargetLocale] = useState<Locale>(defaultTargetLocale);
  const [generateSeoFields, setGenerateSeoFields] = useState(true);
  const [generateLocalizedSlug, setGenerateLocalizedSlug] = useState(true);
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const [preview, setPreview] = useState<PreviewDraft | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);
  const [selectedBulkTargets, setSelectedBulkTargets] = useState<Locale[]>([]);
  const [bulkRunning, setBulkRunning] = useState(false);
  const [bulkStates, setBulkStates] = useState<Partial<Record<Locale, BulkLocalizationState>>>({});
  const [bulkSummary, setBulkSummary] = useState<BulkSummary | null>(null);
  const [pending, startTransition] = useTransition();
  const bulkSummaryRef = useRef<HTMLDivElement>(null);
  const source = localeValues[sourceLocale];
  const target = localeValues[targetLocale];
  const sourceDisabled = !enabledLocaleSet.has(sourceLocale);
  const targetDisabled = !enabledLocaleSet.has(targetLocale);
  const targetHasContent = hasTargetContent(target);
  const sourceTags = useMemo(() => joinTags(source.tags), [source.tags]);
  const missingTargetLocales = useMemo(
    () => routing.locales.filter((locale) => enabledLocaleSet.has(locale) && locale !== sourceLocale && isMissingTranslation(localeValues[locale])),
    [enabledLocaleSet, localeValues, sourceLocale]
  );
  const disabledMissingTargetLocales = useMemo(
    () => routing.locales.filter((locale) => !enabledLocaleSet.has(locale) && locale !== sourceLocale && isMissingTranslation(localeValues[locale])),
    [enabledLocaleSet, localeValues, sourceLocale]
  );

  useEffect(() => {
    if (bulkRunning) return;
    setSelectedBulkTargets((current) => {
      const allowed = new Set(missingTargetLocales);
      const retained = current.filter((locale) => allowed.has(locale));
      const next = [...retained, ...missingTargetLocales.filter((locale) => !retained.includes(locale))];
      return next;
    });
  }, [bulkRunning, missingTargetLocales]);

  function buildLocalizationFormData(target: Locale) {
    const formData = new FormData();
    formData.set("postId", postId || "draft");
    formData.set("sourceLocale", sourceLocale);
    formData.set("targetLocale", target);
    formData.set("generateSeoFields", generateSeoFields ? "true" : "false");
    formData.set("generateLocalizedSlug", generateLocalizedSlug ? "true" : "false");
    formData.set("sourceTitle", source.title);
    formData.set("sourceSlug", source.slug);
    formData.set("sourceExcerpt", source.excerpt);
    formData.set("sourceContent", source.content);
    formData.set("sourceSeoTitle", source.seoTitle);
    formData.set("sourceFocusKeyword", source.focusKeyword);
    formData.set("sourceMetaDescription", source.metaDescription);
    formData.set("sourceOgTitle", source.ogTitle);
    formData.set("sourceOgDescription", source.ogDescription);
    formData.set("sourceTags", sourceTags);
    return formData;
  }

  function applyDraftToLocale(locale: Locale, draft: BlogLocalizationDraft) {
    return onApply(locale, draft) || { appliedTagNames: [], missingTagNames: [] };
  }

  function generate({ applyAfterGenerate = false } = {}) {
    setMessage(null);
    setPreview(null);

    if (sourceLocale === targetLocale) {
      setMessage({ type: "error", text: "源语言和目标语言不能相同。" });
      return;
    }

    if (!source.title.trim() && !source.content.trim()) {
      setMessage({ type: "error", text: "源语言必须至少有标题或正文。" });
      return;
    }

    if (applyAfterGenerate && targetHasContent && !overwriteExisting) {
      setMessage({ type: "error", text: "目标语言已经有内容。如需覆盖，请先勾选允许覆盖。" });
      return;
    }

    const formData = buildLocalizationFormData(targetLocale);

    startTransition(async () => {
      const result = await generateBlogLocalizationDraft(formData);
      if (!result.ok || !result.draft) {
        setMessage({ type: "error", text: result.error || "AI 生成失败，请稍后再试。" });
        return;
      }

      setPreview(result.draft);
      if (applyAfterGenerate) {
        const applyResult = applyDraftToLocale(targetLocale, result.draft);
        const missingTags = applyResult.missingTagNames.length ? ` 未应用标签：${applyResult.missingTagNames.join("、")}。` : "";
        setMessage({ type: "success", text: `AI 生成内容已应用到目标语言字段。${missingTags}请点击「保存文章」后才会真正保存。` });
        return;
      }

      setMessage({ type: "success", text: "AI 草稿已生成，请预览后再应用。" });
    });
  }

  function applyDraft() {
    if (!preview) return;
    if (targetHasContent && !overwriteExisting) {
      setMessage({ type: "error", text: "目标语言已经有内容。如需覆盖，请先勾选允许覆盖。" });
      return;
    }

    const applyResult = applyDraftToLocale(targetLocale, preview);
    const missingTags = applyResult.missingTagNames.length ? ` 未应用标签：${applyResult.missingTagNames.join("、")}。` : "";
    setMessage({ type: "success", text: `AI 生成内容已应用到目标语言字段。${missingTags}请点击「保存文章」后才会真正保存。` });
  }

  async function generateAndApplyMissingLanguages() {
    setMessage(null);
    setBulkSummary(null);

    if (!source.title.trim() && !source.content.trim()) {
      setBulkSummary({
        applied: [],
        failed: [{ locale: sourceLocale, message: "源语言必须至少有标题或正文。" }],
        skipped: []
      });
      return;
    }

    if (source.content.length > MAX_BULK_SOURCE_CONTENT_LENGTH) {
      setBulkSummary({
        applied: [],
        failed: [{ locale: sourceLocale, message: "当前文章内容过长，不适合批量生成。请使用单语言生成，或缩短内容后再试。" }],
        skipped: []
      });
      return;
    }

    const targets = selectedBulkTargets.filter((locale) => locale !== sourceLocale);
    if (!targets.length) {
      setBulkSummary({
        applied: [],
        failed: [{ locale: sourceLocale, message: "请选择至少一个缺失的启用语言。" }],
        skipped: []
      });
      return;
    }

    const summary: BulkSummary = { applied: [], failed: [], skipped: [] };
    const initialStates: Partial<Record<Locale, BulkLocalizationState>> = {};
    routing.locales.forEach((locale) => {
      if (locale === sourceLocale) {
        initialStates[locale] = { status: "skipped", message: "源语言" };
        summary.skipped.push({ locale, reason: "源语言" });
      } else if (!enabledLocaleSet.has(locale)) {
        initialStates[locale] = { status: "skipped", message: "语言已禁用" };
        summary.skipped.push({ locale, reason: "语言已禁用" });
      } else if (!isMissingTranslation(localeValues[locale])) {
        initialStates[locale] = { status: "skipped", message: "已有内容" };
        summary.skipped.push({ locale, reason: "已有内容" });
      } else if (targets.includes(locale)) {
        initialStates[locale] = { status: "waiting", message: "等待生成" };
      } else {
        initialStates[locale] = { status: "skipped", message: "未选择" };
        summary.skipped.push({ locale, reason: "未选择" });
      }
    });

    setBulkStates(initialStates);
    setBulkRunning(true);

    for (const locale of targets) {
      if (!isMissingTranslation(localeValues[locale])) {
        setBulkStates((current) => ({ ...current, [locale]: { status: "skipped", message: "已有内容" } }));
        if (!summary.skipped.some((item) => item.locale === locale)) summary.skipped.push({ locale, reason: "已有内容" });
        continue;
      }

      setBulkStates((current) => ({ ...current, [locale]: { status: "generating", message: "生成中..." } }));

      try {
        const result = await generateBlogLocalizationDraft(buildLocalizationFormData(locale));
        if (!result.ok || !result.draft) {
          const error = result.error || "AI 生成失败，请稍后再试。";
          summary.failed.push({ locale, message: error });
          setBulkStates((current) => ({ ...current, [locale]: { status: "failed", message: error } }));
          continue;
        }

        const applyResult = applyDraftToLocale(locale, result.draft);
        const warningCount = result.draft.warnings.length;
        summary.applied.push({ locale, missingTagNames: applyResult.missingTagNames, warningCount });
        setBulkStates((current) => ({
          ...current,
          [locale]: {
            status: "applied",
            message: "已应用到表单",
            missingTagNames: applyResult.missingTagNames,
            warningCount
          }
        }));
      } catch (error) {
        const message = error instanceof Error ? error.message : "AI 生成失败，请稍后再试。";
        summary.failed.push({ locale, message });
        setBulkStates((current) => ({ ...current, [locale]: { status: "failed", message } }));
      }
    }

    setBulkRunning(false);
    setBulkSummary(summary);
    requestAnimationFrame(() => bulkSummaryRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }));
  }

  return (
    <section className="space-y-4 rounded-md border bg-card p-5">
      <div>
        <h2 className="text-lg font-semibold">AI Localization</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          使用 DeepSeek 生成单个目标语言草稿。生成结果只会预览，Apply 后仍需手动保存文章。
        </p>
      </div>

      {message ? (
        <p className={[
          "rounded-md border px-3 py-2 text-sm",
          message.type === "success" ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "",
          message.type === "error" ? "border-destructive/30 bg-destructive/10 text-destructive" : "",
          message.type === "info" ? "bg-muted text-muted-foreground" : ""
        ].join(" ")}>
          {message.text}
        </p>
      ) : null}

      {sourceDisabled || targetDisabled ? (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {sourceDisabled && targetDisabled
            ? "源语言和目标语言当前都未启用。你仍可手动生成/应用内容，但这些内容不会在前台显示，除非重新启用对应语言。"
            : sourceDisabled
              ? "源语言当前未启用。你仍可将其作为手动生成来源，但该语言内容不会在前台显示。"
              : "目标语言当前未启用。你仍可手动生成/应用内容，但这些内容不会在前台显示，除非重新启用该语言。"}
        </p>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        <label className="space-y-2 text-sm">
          <span className="font-medium">Source Language</span>
          <select value={sourceLocale} onChange={(event) => setSourceLocale(event.target.value as Locale)} className="h-10 w-full rounded-md border bg-background px-3">
            {routing.locales.map((locale) => <option key={locale} value={locale}>{localeLabels[locale]}{enabledLocaleSet.has(locale) ? "" : " · Disabled"}</option>)}
          </select>
        </label>
        <label className="space-y-2 text-sm">
          <span className="font-medium">Target Language</span>
          <select value={targetLocale} onChange={(event) => setTargetLocale(event.target.value as Locale)} className="h-10 w-full rounded-md border bg-background px-3">
            {routing.locales.map((locale) => <option key={locale} value={locale}>{localeLabels[locale]}{enabledLocaleSet.has(locale) ? "" : " · Disabled"}</option>)}
          </select>
        </label>
      </div>

      <div className="grid gap-3 text-sm md:grid-cols-3">
        <label className="flex items-center gap-2 rounded-md border bg-background p-3">
          <input type="checkbox" checked={generateSeoFields} onChange={(event) => setGenerateSeoFields(event.target.checked)} />
          Generate SEO Fields
        </label>
        <label className="flex items-center gap-2 rounded-md border bg-background p-3">
          <input type="checkbox" checked={generateLocalizedSlug} onChange={(event) => setGenerateLocalizedSlug(event.target.checked)} />
          Generate Localized Slug
        </label>
        <label className="flex items-center gap-2 rounded-md border bg-background p-3">
          <input type="checkbox" checked={overwriteExisting} onChange={(event) => setOverwriteExisting(event.target.checked)} />
          Overwrite Existing Target Content
        </label>
      </div>

      {targetHasContent && !overwriteExisting ? (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          目标语言已有内容。默认不会覆盖，请确认后再勾选覆盖。
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => generate()} disabled={pending}>
          {pending ? "Generating..." : "Generate localized draft"}
        </Button>
        <Button type="button" variant="outline" onClick={() => generate({ applyAfterGenerate: true })} disabled={pending}>
          {pending ? "Generating..." : "Generate & Apply"}
        </Button>
      </div>

      <div className="space-y-4 border-t pt-4">
        <div>
          <h3 className="text-base font-semibold">Bulk Localization</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            自动检测缺失的启用语言，逐个调用 DeepSeek 生成并应用到当前表单。每个目标语言会调用一次 DeepSeek。
          </p>
        </div>

        <div className="rounded-md border bg-muted/20 p-3 text-xs text-muted-foreground">
          生成结果只会应用到当前表单，请点击「保存文章」后才会真正保存。默认不会覆盖已有语言版本，也不会默认生成已禁用语言。
        </div>

        <div className="grid gap-2">
          {routing.locales.map((locale) => {
            const isSource = locale === sourceLocale;
            const missing = isMissingTranslation(localeValues[locale]);
            const localeDisabled = !enabledLocaleSet.has(locale);
            const selected = selectedBulkTargets.includes(locale);
            const state = bulkStates[locale];
            const disabled = bulkRunning || isSource || localeDisabled || !missing;
            return (
              <label key={locale} className={[
                "flex items-center justify-between gap-3 rounded-md border bg-background p-3 text-sm",
                isSource ? "opacity-70" : ""
              ].join(" ")}>
                <span className="flex min-w-0 items-center gap-3">
                  <input
                    type="checkbox"
                    checked={!isSource && missing && selected}
                    disabled={disabled}
                    onChange={(event) => {
                      const checked = event.target.checked;
                      setSelectedBulkTargets((current) => checked
                        ? Array.from(new Set([...current, locale]))
                        : current.filter((item) => item !== locale));
                    }}
                  />
                  <span className="min-w-0">
                    <span className="block font-medium">{localeLabels[locale]}</span>
                    <span className="block text-xs text-muted-foreground">
                      {isSource ? "Source language" : localeDisabled ? "Disabled · not generated by default" : missing ? "Missing" : "Already has content"}
                    </span>
                  </span>
                </span>
                <span className="shrink-0 text-right text-xs">
                  {state ? <BulkStatusBadge state={state} /> : null}
                </span>
              </label>
            );
          })}
        </div>

        {!missingTargetLocales.length ? (
          <p className="rounded-md border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">No missing enabled languages to generate.</p>
        ) : null}

        {disabledMissingTargetLocales.length ? (
          <p className="rounded-md border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
            {disabledMissingTargetLocales.length} 个禁用语言缺内容，但不会默认生成：{disabledMissingTargetLocales.map((locale) => localeLabels[locale]).join("、")}。
          </p>
        ) : null}

        {source.content.length > MAX_BULK_SOURCE_CONTENT_LENGTH ? (
          <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            当前文章内容过长，不适合批量生成。请使用单语言生成，或缩短内容后再试。
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            onClick={generateAndApplyMissingLanguages}
            disabled={bulkRunning || pending || !missingTargetLocales.length || !selectedBulkTargets.length || source.content.length > MAX_BULK_SOURCE_CONTENT_LENGTH}
          >
            {bulkRunning ? "Generating missing languages..." : "Generate & Apply Missing Languages"}
          </Button>
          <span className="text-xs text-muted-foreground">Each selected target language will call DeepSeek once.</span>
        </div>

        {bulkSummary ? (
          <div ref={bulkSummaryRef} className="space-y-3 rounded-md border bg-background p-4 text-sm">
            <div>
              <h4 className="font-semibold">批量生成结果</h4>
              <p className="mt-1 text-xs text-muted-foreground">这些修改只是应用到当前表单。请点击「保存文章」后才会真正保存。保存前请检查每个生成语言版本的 SEO Quality。</p>
            </div>
            <BulkSummaryList title="已应用" items={bulkSummary.applied.map((item) => {
              const details = [
                item.warningCount ? `${item.warningCount} 个提醒` : "",
                item.missingTagNames.length ? `未应用标签：${item.missingTagNames.join("、")}` : ""
              ].filter(Boolean).join("；");
              return `${localeLabels[item.locale]}${details ? `（${details}）` : ""}`;
            })} />
            <BulkSummaryList title="失败" items={bulkSummary.failed.map((item) => `${localeLabels[item.locale]}：${item.message}`)} />
            <BulkSummaryList title="已跳过" items={bulkSummary.skipped.map((item) => `${localeLabels[item.locale]}：${item.reason}`)} />
          </div>
        ) : null}
      </div>

      {preview ? (
        <div className="space-y-4 border-t pt-4">
          <div className="grid gap-4 md:grid-cols-2">
            <PreviewItem label="Title" value={preview.title} />
            <PreviewItem label="Slug" value={preview.slug} mono />
            <PreviewItem label="Excerpt" value={preview.excerpt} />
            <PreviewItem label="SEO Title" value={preview.seoTitle} />
            <PreviewItem label="Focus Keyword" value={preview.focusKeyword} />
            <PreviewItem label="Meta Description" value={preview.metaDescription} />
            <PreviewItem label="OG Title" value={preview.ogTitle} />
            <PreviewItem label="OG Description" value={preview.ogDescription} />
            <PreviewItem label="Tags" value={preview.tags.join(", ")} />
          </div>

          {preview.warnings.length ? (
            <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              <p className="font-medium">AI output may have changed code blocks, inline code, links, or images. Please review carefully before applying.</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {preview.warnings.map((warning) => <li key={warning.code}>{warning.message}</li>)}
              </ul>
            </div>
          ) : null}

          <label className="space-y-2 text-sm">
            <span className="font-medium">Content Markdown Preview</span>
            <textarea readOnly value={preview.content} rows={12} className="w-full rounded-md border bg-muted/30 px-3 py-2 font-mono text-xs" />
          </label>

          <p className="rounded-md border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
            请确认生成的 slug 唯一后再保存文章。
          </p>
          <Button type="button" variant="outline" onClick={applyDraft}>Apply to target language</Button>
        </div>
      ) : null}
    </section>
  );
}

function PreviewItem({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-md border bg-background p-3">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className={mono ? "mt-1 break-words font-mono text-sm" : "mt-1 whitespace-pre-wrap break-words text-sm"}>{value || "—"}</dd>
    </div>
  );
}

function BulkStatusBadge({ state }: { state: BulkLocalizationState }) {
  const styles: Record<BulkLocalizationStatus, string> = {
    waiting: "border-slate-300 bg-slate-50 text-slate-700",
    generating: "border-blue-300 bg-blue-50 text-blue-800",
    applied: "border-emerald-300 bg-emerald-50 text-emerald-800",
    failed: "border-destructive/30 bg-destructive/10 text-destructive",
    skipped: "border-muted bg-muted/40 text-muted-foreground"
  };
  const labels: Record<BulkLocalizationStatus, string> = {
    waiting: "Waiting",
    generating: "Generating",
    applied: "Applied",
    failed: "Failed",
    skipped: "Skipped"
  };
  const details = [
    state.message,
    state.warningCount ? `${state.warningCount} warnings` : "",
    state.missingTagNames?.length ? `Missing tags: ${state.missingTagNames.join(", ")}` : ""
  ].filter(Boolean).join(" · ");
  return (
    <span className={["inline-flex max-w-[220px] flex-col items-end rounded-md border px-2 py-1", styles[state.status]].join(" ")}>
      <span className="font-medium">{labels[state.status]}</span>
      {details ? <span className="truncate text-[11px]">{details}</span> : null}
    </span>
  );
}

function BulkSummaryList({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <p className="font-medium">{title}</p>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-muted-foreground">
        {items.map((item) => <li key={item}>{item}</li>)}
      </ul>
    </div>
  );
}
