"use client";

import { useMemo, useState, useTransition } from "react";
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

export function BlogAiLocalizationPanel({
  postId,
  defaultSourceLocale,
  defaultTargetLocale,
  localeValues,
  onApply
}: {
  postId?: string;
  defaultSourceLocale: Locale;
  defaultTargetLocale: Locale;
  localeValues: Record<Locale, BlogAiLocaleValue>;
  onApply: (locale: Locale, draft: BlogLocalizationDraft) => void;
}) {
  const [sourceLocale, setSourceLocale] = useState<Locale>(defaultSourceLocale);
  const [targetLocale, setTargetLocale] = useState<Locale>(defaultTargetLocale);
  const [generateSeoFields, setGenerateSeoFields] = useState(true);
  const [generateLocalizedSlug, setGenerateLocalizedSlug] = useState(true);
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const [preview, setPreview] = useState<PreviewDraft | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const source = localeValues[sourceLocale];
  const target = localeValues[targetLocale];
  const targetHasContent = hasTargetContent(target);
  const sourceTags = useMemo(() => (source.tags || []).join(", "), [source.tags]);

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

    const formData = new FormData();
    formData.set("postId", postId || "draft");
    formData.set("sourceLocale", sourceLocale);
    formData.set("targetLocale", targetLocale);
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

    startTransition(async () => {
      const result = await generateBlogLocalizationDraft(formData);
      if (!result.ok || !result.draft) {
        setMessage({ type: "error", text: result.error || "AI 生成失败，请稍后再试。" });
        return;
      }

      setPreview(result.draft);
      if (applyAfterGenerate) {
        onApply(targetLocale, result.draft);
        setMessage({ type: "success", text: "AI 生成内容已应用到目标语言字段。请点击「保存文章」后才会真正保存。" });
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

    onApply(targetLocale, preview);
    setMessage({ type: "success", text: "AI 生成内容已应用到目标语言字段。请点击「保存文章」后才会真正保存。" });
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

      <div className="grid gap-4 md:grid-cols-2">
        <label className="space-y-2 text-sm">
          <span className="font-medium">Source Language</span>
          <select value={sourceLocale} onChange={(event) => setSourceLocale(event.target.value as Locale)} className="h-10 w-full rounded-md border bg-background px-3">
            {routing.locales.map((locale) => <option key={locale} value={locale}>{localeLabels[locale]}</option>)}
          </select>
        </label>
        <label className="space-y-2 text-sm">
          <span className="font-medium">Target Language</span>
          <select value={targetLocale} onChange={(event) => setTargetLocale(event.target.value as Locale)} className="h-10 w-full rounded-md border bg-background px-3">
            {routing.locales.map((locale) => <option key={locale} value={locale}>{localeLabels[locale]}</option>)}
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
