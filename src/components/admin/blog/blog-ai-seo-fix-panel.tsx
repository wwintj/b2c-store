"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { ReactNode } from "react";
import type { Locale } from "@/i18n/routing";
import { createBlogSeoFixTags, generateBlogSeoFixPreview } from "@/lib/admin/blog-ai-seo-fix-actions";
import type {
  BlogAiSeoFixFieldUpdates,
  BlogAiSeoFixImageAltSuggestion,
  BlogAiSeoFixResult
} from "@/lib/ai/deepseek-blog-seo-fix";
import type { BlogSeoQualityResult } from "@/lib/blog-seo-quality";
import { Button } from "@/components/ui/button";

export type BlogAiSeoFixLocaleValue = {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  seoTitle: string;
  focusKeyword: string;
  metaDescription: string;
  ogTitle: string;
  ogDescription: string;
  tags: string[];
};

export type BlogAiSeoFixApplyPayload = {
  fieldUpdates: BlogAiSeoFixFieldUpdates;
  content?: string;
};

export type BlogAiSeoFixApplyResult = {
  appliedFields: string[];
  skippedFields: string[];
  missingTags?: string[];
  createdTags?: string[];
  notAppliedTags?: string[];
};

export type BlogAiSeoFixTagOption = {
  id: string;
  name: string;
};

const fieldLabels: Record<keyof BlogAiSeoFixFieldUpdates, string> = {
  title: "Title",
  slug: "Slug",
  excerpt: "Excerpt",
  seoTitle: "SEO Title",
  focusKeyword: "Focus Keyword",
  metaDescription: "Meta Description",
  ogTitle: "OG Title",
  ogDescription: "OG Description",
  tags: "Tags"
};

const defaultSelectedFields = new Set<keyof BlogAiSeoFixFieldUpdates>([
  "excerpt",
  "seoTitle",
  "focusKeyword",
  "metaDescription",
  "ogTitle",
  "ogDescription",
  "tags"
]);

function updateMissingMarkdownImageAlt(content: string, suggestions: BlogAiSeoFixImageAltSuggestion[]) {
  let nextContent = content;

  for (const suggestion of suggestions) {
    const escapedUrl = suggestion.imageUrl.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(`!\\[\\s*\\]\\(${escapedUrl}([^)]*)\\)`, "g");
    const safeAlt = suggestion.suggestedAlt.replace(/]/g, "").trim();
    if (!safeAlt) continue;
    nextContent = nextContent.replace(pattern, `![${safeAlt}](${suggestion.imageUrl}$1)`);
  }

  return nextContent;
}

function formatFieldValue(field: keyof BlogAiSeoFixFieldUpdates, value: string | string[] | undefined) {
  if (Array.isArray(value)) return value.join(", ");
  return value || "—";
}

export function BlogAiSeoFixPanel({
  postId,
  locale,
  value,
  qualityResult,
  disabledLocale = false,
  onApply,
  onApplyCreatedTags
}: {
  postId?: string;
  locale: Locale;
  value: BlogAiSeoFixLocaleValue;
  qualityResult: BlogSeoQualityResult;
  disabledLocale?: boolean;
  onApply: (locale: Locale, payload: BlogAiSeoFixApplyPayload) => BlogAiSeoFixApplyResult;
  onApplyCreatedTags: (tags: BlogAiSeoFixTagOption[]) => BlogAiSeoFixApplyResult;
}) {
  const resultRef = useRef<HTMLDivElement>(null);
  const [preview, setPreview] = useState<BlogAiSeoFixResult | null>(null);
  const [selectedFields, setSelectedFields] = useState<Set<keyof BlogAiSeoFixFieldUpdates>>(new Set());
  const [selectedImageUrls, setSelectedImageUrls] = useState<Set<string>>(new Set());
  const [selectedMissingTags, setSelectedMissingTags] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);
  const [lastApplyResult, setLastApplyResult] = useState<BlogAiSeoFixApplyResult | null>(null);
  const [pending, startTransition] = useTransition();
  const [creatingTags, startCreatingTags] = useTransition();
  const fieldEntries = useMemo(() => preview ? Object.entries(preview.fieldUpdates).filter(([, fieldValue]) => {
    if (Array.isArray(fieldValue)) return fieldValue.length > 0;
    return Boolean(fieldValue);
  }) as Array<[keyof BlogAiSeoFixFieldUpdates, string | string[]]> : [], [preview]);

  useEffect(() => {
    if (!preview) return;
    setSelectedFields(new Set(fieldEntries.filter(([field]) => defaultSelectedFields.has(field)).map(([field]) => field)));
    setSelectedImageUrls(new Set());
    setSelectedMissingTags(new Set());
  }, [fieldEntries, preview]);

  useEffect(() => {
    if (!lastApplyResult) return;
    window.setTimeout(() => {
      resultRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 50);
  }, [lastApplyResult]);

  function askAiForFixes() {
    setMessage(null);
    setPreview(null);
    setLastApplyResult(null);
    setSelectedMissingTags(new Set());

    if (!value.title.trim() && !value.content.trim()) {
      setMessage({ type: "error", text: "当前语言标题和正文为空，无法生成 AI SEO 修复建议。" });
      return;
    }

    const formData = new FormData();
    formData.set("postId", postId || "draft");
    formData.set("locale", locale);
    formData.set("title", value.title);
    formData.set("slug", value.slug);
    formData.set("excerpt", value.excerpt);
    formData.set("content", value.content);
    formData.set("seoTitle", value.seoTitle);
    formData.set("focusKeyword", value.focusKeyword);
    formData.set("metaDescription", value.metaDescription);
    formData.set("ogTitle", value.ogTitle);
    formData.set("ogDescription", value.ogDescription);
    formData.set("tags", value.tags.join(", "));
    formData.set("qualityScore", String(qualityResult.score));
    formData.set("qualityStatus", qualityResult.status);
    formData.set("qualityIssues", JSON.stringify(qualityResult.issues));

    startTransition(async () => {
      const result = await generateBlogSeoFixPreview(formData);
      if (!result.ok || !result.preview) {
        setMessage({ type: "error", text: result.error || "AI SEO 修复建议生成失败，请稍后再试。" });
        return;
      }
      setPreview(result.preview);
      setMessage({ type: "success", text: "AI SEO 修复建议已生成。请预览并选择需要应用的字段。" });
    });
  }

  function toggleField(field: keyof BlogAiSeoFixFieldUpdates) {
    setSelectedFields((current) => {
      const next = new Set(current);
      if (next.has(field)) next.delete(field);
      else next.add(field);
      return next;
    });
  }

  function toggleImageSuggestion(imageUrl: string) {
    setSelectedImageUrls((current) => {
      const next = new Set(current);
      if (next.has(imageUrl)) next.delete(imageUrl);
      else next.add(imageUrl);
      return next;
    });
  }

  function applySelectedFixes() {
    if (!preview) return;
    const fieldUpdates: BlogAiSeoFixFieldUpdates = {};
    for (const field of selectedFields) {
      const fieldValue = preview.fieldUpdates[field];
      if (field === "tags") {
        if (Array.isArray(fieldValue) && fieldValue.length) fieldUpdates.tags = fieldValue;
      } else if (typeof fieldValue === "string" && fieldValue) {
        fieldUpdates[field] = fieldValue;
      }
    }

    const selectedImageSuggestions = preview.imageAltSuggestions.filter((suggestion) => selectedImageUrls.has(suggestion.imageUrl));
    const content = selectedImageSuggestions.length
      ? updateMissingMarkdownImageAlt(value.content, selectedImageSuggestions)
      : undefined;

    if (!Object.keys(fieldUpdates).length && !content) {
      setMessage({ type: "error", text: "请先勾选至少一个字段或图片 alt 建议。" });
      return;
    }

    const result = onApply(locale, { fieldUpdates, content });
    setLastApplyResult(result);
    setSelectedMissingTags(new Set(result.missingTags || []));
    if (result.appliedFields.length) {
      setMessage({
        type: "success",
        text: `AI SEO 修复建议已应用到当前表单。已更新：${result.appliedFields.join("、")}。请点击「保存文章」后才会真正保存。`
      });
      return;
    }

    setMessage({
      type: "error",
      text: "没有应用任何修复项。请至少选择一个字段，或者当前字段已经与 AI 建议内容一致。"
    });
  }

  function toggleMissingTag(name: string) {
    setSelectedMissingTags((current) => {
      const next = new Set(current);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  function createSelectedTagsAndApply() {
    const names = Array.from(selectedMissingTags);
    if (!names.length) {
      setMessage({ type: "error", text: "请至少选择一个需要创建的 tag。" });
      return;
    }

    const formData = new FormData();
    formData.set("locale", locale);
    formData.set("tagNames", JSON.stringify(names));

    startCreatingTags(async () => {
      const result = await createBlogSeoFixTags(formData);
      if (!result.ok) {
        setMessage({ type: "error", text: result.error || "创建 tag 失败，请稍后再试。" });
        return;
      }

      const applyResult = onApplyCreatedTags(result.tags);
      const skipped = [...applyResult.skippedFields, ...(result.skipped || [])];
      const finalResult = {
        ...applyResult,
        skippedFields: skipped,
        createdTags: result.tags.map((tag) => tag.name),
        notAppliedTags: result.skipped || []
      };
      setLastApplyResult(finalResult);
      setSelectedMissingTags(new Set());
      setMessage({
        type: result.tags.length ? "success" : "error",
        text: result.tags.length
          ? "缺失的 Tags 已创建并应用到当前表单。请点击「保存文章」后，才会关联到这篇文章。"
          : "没有创建新的 tag。"
      });
    });
  }

  return (
    <div className="space-y-4 rounded-md border bg-background p-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <h3 className="font-semibold">AI SEO Fix Assistant</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            基于当前语言的 SEO Quality issues 生成修复建议。Apply 只写入表单，不会自动保存或发布。
          </p>
        </div>
        <Button type="button" variant="outline" onClick={askAiForFixes} disabled={pending}>
          {pending ? "Asking AI..." : "Ask AI for Fixes"}
        </Button>
      </div>

      {qualityResult.issues.length === 0 ? (
        <p className="rounded-md border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
          No major SEO issues detected. AI may still suggest refinements.
        </p>
      ) : null}

      {disabledLocale ? (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          当前语言未启用。你仍可手动生成并应用 AI SEO 修复，但保存后不会在前台显示，除非重新启用该语言。
        </p>
      ) : null}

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

      {preview ? (
        <div className="space-y-4 border-t pt-4">
          {lastApplyResult ? (
            <div ref={resultRef} className={lastApplyResult.appliedFields.length || lastApplyResult.createdTags?.length ? "rounded-md border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-800 shadow-sm ring-2 ring-emerald-200/70" : "rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 shadow-sm ring-2 ring-amber-200/70"}>
              <p className="font-semibold">Last applied result</p>
              {lastApplyResult.appliedFields.length ? (
                <p className="mt-1">已更新：{lastApplyResult.appliedFields.join("、")}。</p>
              ) : (
                <p className="mt-1">没有实际变更。</p>
              )}
              {lastApplyResult.skippedFields.length ? (
                <p className="mt-1">未应用：{lastApplyResult.skippedFields.join("、")}。</p>
              ) : null}
              {lastApplyResult.missingTags?.length ? (
                <div className="mt-3 rounded-md border border-amber-300 bg-white/60 p-3 text-amber-950">
                  <p className="font-medium">Missing tags（{lastApplyResult.missingTags.length}）</p>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {lastApplyResult.missingTags.map((name) => (
                      <label key={name} className="flex items-center gap-2 rounded border bg-white/60 px-2 py-1.5">
                        <input type="checkbox" checked={selectedMissingTags.has(name)} onChange={() => toggleMissingTag(name)} />
                        <span>{name}</span>
                      </label>
                    ))}
                  </div>
                  <Button type="button" size="sm" className="mt-3" onClick={createSelectedTagsAndApply} disabled={creatingTags || !selectedMissingTags.size}>
                    {creatingTags ? "Creating tags..." : "Create selected tags and apply"}
                  </Button>
                </div>
              ) : null}
              {lastApplyResult.createdTags?.length ? (
                <p className="mt-1">已创建并应用 Tags：{lastApplyResult.createdTags.join("、")}。</p>
              ) : null}
              {lastApplyResult.notAppliedTags?.length ? (
                <p className="mt-1">未创建/未应用 Tags：{lastApplyResult.notAppliedTags.join("、")}。</p>
              ) : null}
              <p className="mt-1 font-medium">这些修改只是应用到当前表单。请点击「保存文章」后才会真正保存。</p>
            </div>
          ) : null}

          <div className="rounded-md border bg-muted/30 p-3 text-sm">
            <p className="font-medium">AI Fix Preview</p>
            <p className="mt-1 text-muted-foreground">{preview.summary}</p>
          </div>

          <PreviewSection title="Field Updates" empty="AI 没有返回可直接应用的字段修复。">
            {fieldEntries.map(([field, fieldValue]) => (
              <label key={field} className="flex gap-3 rounded-md border bg-card p-3 text-sm">
                <input
                  type="checkbox"
                  checked={selectedFields.has(field)}
                  onChange={() => toggleField(field)}
                  className="mt-1"
                />
                <span>
                  <span className="block font-medium">{fieldLabels[field]}</span>
                  <span className={field === "slug" ? "mt-1 block break-words font-mono text-xs text-muted-foreground" : "mt-1 block whitespace-pre-wrap break-words text-muted-foreground"}>
                    {formatFieldValue(field, fieldValue)}
                  </span>
                  {(field === "title" || field === "slug") ? (
                    <span className="mt-1 block text-xs text-amber-700">Title / slug 默认不勾选，请确认会影响展示或 URL 后再应用。</span>
                  ) : null}
                </span>
              </label>
            ))}
          </PreviewSection>

          <PreviewSection title="Image Alt Suggestions" empty="暂无图片 alt 建议。">
            {preview.imageAltSuggestions.map((suggestion) => (
              <label key={`${suggestion.imageUrl}-${suggestion.suggestedAlt}`} className="flex gap-3 rounded-md border bg-card p-3 text-sm">
                <input
                  type="checkbox"
                  checked={selectedImageUrls.has(suggestion.imageUrl)}
                  onChange={() => toggleImageSuggestion(suggestion.imageUrl)}
                  className="mt-1"
                />
                <span className="min-w-0">
                  <span className="block break-words font-mono text-xs text-muted-foreground">{suggestion.imageUrl}</span>
                  <span className="mt-1 block font-medium">Suggested alt: {suggestion.suggestedAlt}</span>
                  {suggestion.reason ? <span className="mt-1 block text-muted-foreground">{suggestion.reason}</span> : null}
                  <span className="mt-1 block text-xs text-muted-foreground">只会替换 Markdown 中空 alt 的图片，不会覆盖已有 alt。</span>
                </span>
              </label>
            ))}
          </PreviewSection>

          <PreviewSection title="Content Suggestions" empty="暂无正文建议。">
            {preview.contentSuggestions.map((suggestion, index) => (
              <div key={`${suggestion.type}-${index}`} className="rounded-md border bg-card p-3 text-sm">
                <p className="font-medium">{suggestion.type}</p>
                {suggestion.reason ? <p className="mt-1 text-muted-foreground">{suggestion.reason}</p> : null}
                {suggestion.suggestedText ? <p className="mt-2 whitespace-pre-wrap rounded bg-muted/40 p-2">{suggestion.suggestedText}</p> : null}
                {suggestion.suggestedHeadings?.length ? (
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
                    {suggestion.suggestedHeadings.map((heading) => <li key={heading}>{heading}</li>)}
                  </ul>
                ) : null}
                <p className="mt-2 text-xs text-muted-foreground">正文建议仅展示，不会自动插入。</p>
              </div>
            ))}
          </PreviewSection>

          <PreviewSection title="Internal Link Suggestions" empty="暂无内部链接建议。">
            {preview.internalLinkSuggestions.map((suggestion, index) => (
              <div key={`${suggestion.anchorText}-${index}`} className="rounded-md border bg-card p-3 text-sm">
                <p className="font-medium">{suggestion.anchorText || "Anchor topic"}</p>
                {suggestion.suggestedUrl ? <p className="mt-1 break-words font-mono text-xs text-muted-foreground">{suggestion.suggestedUrl}</p> : null}
                {suggestion.reason ? <p className="mt-1 text-muted-foreground">{suggestion.reason}</p> : null}
                <p className="mt-2 text-xs text-muted-foreground">内部链接建议仅展示，不会自动插入；请只使用真实存在的 URL。</p>
              </div>
            ))}
          </PreviewSection>

          {preview.warnings.length || preview.notes.length ? (
            <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              <p className="font-medium">Warnings / Notes</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {[...preview.warnings, ...preview.notes].map((item) => <li key={item}>{item}</li>)}
              </ul>
            </div>
          ) : null}

          <Button type="button" onClick={applySelectedFixes}>Apply Selected Fixes</Button>
          <p className="text-xs text-muted-foreground">Apply 后仍需点击「保存文章」才会写入数据库。</p>
        </div>
      ) : null}
    </div>
  );
}

function PreviewSection({ title, empty, children }: { title: string; empty: string; children: ReactNode }) {
  const hasChildren = Array.isArray(children) ? children.length > 0 : Boolean(children);

  return (
    <div className="space-y-3">
      <h4 className="font-semibold">{title}</h4>
      {hasChildren ? children : <p className="rounded-md border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">{empty}</p>}
    </div>
  );
}
