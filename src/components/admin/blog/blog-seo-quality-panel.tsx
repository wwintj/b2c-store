"use client";

import { useMemo, useState } from "react";
import { routing, type Locale } from "@/i18n/routing";
import {
  BlogAiSeoFixPanel,
  type BlogAiSeoFixApplyPayload,
  type BlogAiSeoFixApplyResult,
  type BlogAiSeoFixTagOption,
  type BlogAiSeoFixLocaleValue
} from "@/components/admin/blog/blog-ai-seo-fix-panel";
import {
  analyzeBlogSeoQuality,
  type BlogSeoQualityInput,
  type BlogSeoQualityResult,
  type BlogSeoQualityStatus
} from "@/lib/blog-seo-quality";

const localeLabels: Record<Locale, string> = {
  zh: "中文",
  en: "English",
  es: "Español",
  fr: "Français",
  ru: "Русский",
  ar: "العربية"
};

const statusLabels: Record<BlogSeoQualityStatus, string> = {
  good: "Good",
  needs_improvement: "Needs Improvement",
  poor: "Poor",
  missing: "Missing"
};

const statusClasses: Record<BlogSeoQualityStatus, string> = {
  good: "border-emerald-300 bg-emerald-50 text-emerald-800",
  needs_improvement: "border-amber-300 bg-amber-50 text-amber-900",
  poor: "border-red-300 bg-red-50 text-red-800",
  missing: "border-slate-300 bg-slate-50 text-slate-600"
};

const severityClasses = {
  success: "border-emerald-200 bg-emerald-50 text-emerald-800",
  info: "border-sky-200 bg-sky-50 text-sky-800",
  warning: "border-amber-200 bg-amber-50 text-amber-900",
  error: "border-red-200 bg-red-50 text-red-800"
};

const ogImageSourceLabels: Record<BlogSeoQualityResult["summary"]["effectiveOgImageSource"], string> = {
  manual: "Custom URL",
  cover: "Cover fallback",
  site_default: "Site default",
  none: "Missing"
};

export function BlogSeoQualityPanel({
  postId,
  localeValues,
  defaultLocale,
  selectedLocale,
  enabledLocales,
  onSelectedLocaleChange,
  onApplyAiSeoFix,
  onApplyCreatedAiSeoFixTags
}: {
  postId?: string;
  localeValues: Record<Locale, Omit<BlogSeoQualityInput, "locale"> & Pick<BlogAiSeoFixLocaleValue, "ogTitle" | "ogDescription">>;
  defaultLocale: Locale;
  selectedLocale?: Locale;
  enabledLocales?: Locale[];
  onSelectedLocaleChange?: (locale: Locale) => void;
  onApplyAiSeoFix?: (locale: Locale, payload: BlogAiSeoFixApplyPayload) => BlogAiSeoFixApplyResult;
  onApplyCreatedAiSeoFixTags?: (tags: BlogAiSeoFixTagOption[]) => BlogAiSeoFixApplyResult;
}) {
  const enabledLocaleSet = useMemo(() => new Set(enabledLocales?.length ? enabledLocales : routing.locales), [enabledLocales]);
  const [internalSelectedLocale, setInternalSelectedLocale] = useState<Locale>(defaultLocale);
  const currentLocale = selectedLocale ?? internalSelectedLocale;
  const currentLocaleDisabled = !enabledLocaleSet.has(currentLocale);
  const setCurrentLocale = onSelectedLocaleChange ?? setInternalSelectedLocale;
  const results = useMemo(() => Object.fromEntries(routing.locales.map((locale) => [
    locale,
    analyzeBlogSeoQuality({ locale, ...localeValues[locale] })
  ])) as Record<Locale, BlogSeoQualityResult>, [localeValues]);
  const current = results[currentLocale];
  const criticalIssues = current.issues.filter((issue) => issue.severity === "error" || issue.severity === "warning");
  const suggestions = current.issues.filter((issue) => issue.suggestion);

  return (
    <section className="space-y-4 rounded-md border bg-card p-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <h2 className="text-lg font-semibold">SEO Quality</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            规则检查当前表单内容，不调用 AI，不会自动保存或修改文章。
          </p>
        </div>
        <div className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-semibold ${statusClasses[current.status]}`}>
          <span>{current.score}/100</span>
          <span>{statusLabels[current.status]}</span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {routing.locales.map((locale) => {
          const result = results[locale];
          const active = currentLocale === locale;
          const localeDisabled = !enabledLocaleSet.has(locale);
          return (
            <button
              key={locale}
              type="button"
              onClick={() => setCurrentLocale(locale)}
              className={[
                "rounded-full border px-3 py-1.5 text-xs font-medium transition",
                localeDisabled
                  ? active ? "border-slate-300 bg-slate-100 text-slate-700" : "border-slate-200 bg-background text-slate-500 hover:bg-slate-50"
                  : active ? statusClasses[result.status] : "bg-background text-muted-foreground hover:bg-muted"
              ].join(" ")}
            >
              {localeLabels[locale]} · {localeDisabled ? "Disabled" : `${statusLabels[result.status]} ${result.score}`}
            </button>
          );
        })}
      </div>

      {currentLocaleDisabled ? (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          当前语言未启用。SEO Quality 和 AI SEO Fix 仍可用于手动编辑，但优化结果不会在前台显示，也不会进入 sitemap / hreflang，除非重新启用该语言。
        </p>
      ) : null}

      <div className="grid gap-3 text-sm sm:grid-cols-2">
        <Metric label="Title" value={current.summary.hasTitle ? "Yes" : "Missing"} ok={current.summary.hasTitle} />
        <Metric label="Slug" value={current.summary.hasSlug ? "Yes" : "Missing"} ok={current.summary.hasSlug} />
        <Metric label="Content" value={current.summary.hasContent ? "Yes" : "Missing"} ok={current.summary.hasContent} />
        <Metric label="SEO Title" value={current.summary.hasSeoTitle ? "Yes" : "Missing"} ok={current.summary.hasSeoTitle} />
        <Metric label="Focus Keyword" value={current.summary.hasFocusKeyword ? "Yes" : "Missing"} ok={current.summary.hasFocusKeyword} />
        <Metric label="Meta Description" value={current.summary.hasMetaDescription ? "Yes" : "Missing"} ok={current.summary.hasMetaDescription} />
        <Metric label="OG Image" value={ogImageSourceLabels[current.summary.effectiveOgImageSource]} ok={current.summary.hasEffectiveOgImage} />
        <Metric label="Tags" value={current.summary.hasTags ? "Yes" : "Missing"} ok={current.summary.hasTags} />
        <Metric label="Headings" value={`H2 ${current.summary.h2Count} / H3 ${current.summary.h3Count}`} ok={current.summary.h2Count > 0} />
        <Metric label="Images" value={`${current.summary.imageCount} images`} ok={current.summary.imagesMissingAlt === 0} />
        <Metric label="Missing Alt" value={`${current.summary.imagesMissingAlt}`} ok={current.summary.imagesMissingAlt === 0} />
        <Metric label="Internal Links" value={`${current.summary.internalLinkCount}`} ok={current.summary.internalLinkCount > 0} />
        <Metric label="External Links" value={`${current.summary.externalLinkCount}`} ok />
      </div>

      <div className="grid gap-4">
        <IssueList title="Warnings" empty="目前没有明显 warning。" issues={criticalIssues} />
        <IssueList title="Suggestions" empty="暂无额外建议。" issues={suggestions} suggestionsOnly />
      </div>

      {onApplyAiSeoFix ? (
        <BlogAiSeoFixPanel
          postId={postId}
          locale={currentLocale}
          value={localeValues[currentLocale]}
          qualityResult={current}
          disabledLocale={currentLocaleDisabled}
          onApply={onApplyAiSeoFix}
          onApplyCreatedTags={onApplyCreatedAiSeoFixTags || (() => ({ appliedFields: [], skippedFields: ["Tag 创建结果无法应用到当前表单。"] }))}
        />
      ) : null}
    </section>
  );
}

function Metric({ label, value, ok }: { label: string; value: string; ok: boolean }) {
  return (
    <div className="rounded-md border bg-background p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={ok ? "mt-1 font-semibold text-emerald-700" : "mt-1 font-semibold text-amber-700"}>{value}</dd>
    </div>
  );
}

function IssueList({
  title,
  empty,
  issues,
  suggestionsOnly = false
}: {
  title: string;
  empty: string;
  issues: BlogSeoQualityResult["issues"];
  suggestionsOnly?: boolean;
}) {
  return (
    <div className="rounded-md border bg-background p-4">
      <h3 className="font-semibold">{title}</h3>
      {issues.length ? (
        <ul className="mt-3 space-y-2">
          {issues.map((issue) => (
            <li key={`${issue.key}-${issue.message}`} className={`rounded-md border px-3 py-2 text-sm ${severityClasses[issue.severity]}`}>
              <p className="font-medium">{suggestionsOnly ? issue.suggestion : issue.message}</p>
              {!suggestionsOnly && issue.suggestion ? <p className="mt-1 text-xs opacity-80">{issue.suggestion}</p> : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">{empty}</p>
      )}
    </div>
  );
}
