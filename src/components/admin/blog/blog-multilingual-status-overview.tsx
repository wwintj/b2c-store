"use client";

import Link from "next/link";
import type { Locale } from "@/i18n/routing";
import type { BlogSeoQualityInput } from "@/lib/blog-seo-quality";
import {
  getBlogMultilingualStatusItems,
  type BlogMultilingualStatus,
  type BlogTranslationSyncStatus
} from "@/lib/blog-multilingual-status";
import { buildBlogPublicPath } from "@/lib/blog-public-path";

const localeLabels: Record<Locale, string> = {
  zh: "ZH 中文",
  en: "EN English",
  es: "ES Español",
  fr: "FR Français",
  ru: "RU Русский",
  ar: "AR العربية"
};

const statusLabels: Record<BlogMultilingualStatus, string> = {
  missing: "Missing",
  partial: "Partial",
  needs_seo: "Needs SEO",
  complete: "Complete"
};

const syncStatusLabels: Record<BlogTranslationSyncStatus, string> = {
  source: "主语言",
  complete: "已完成",
  possibly_stale: "可能需要同步",
  missing_content: "缺失内容",
  missing_slug: "缺失 slug",
  disabled: "语言已禁用"
};

const statusClasses: Record<BlogMultilingualStatus, string> = {
  missing: "border-slate-300 bg-slate-50 text-slate-600",
  partial: "border-orange-300 bg-orange-50 text-orange-800",
  needs_seo: "border-amber-300 bg-amber-50 text-amber-900",
  complete: "border-emerald-300 bg-emerald-50 text-emerald-800"
};

const syncStatusClasses: Record<BlogTranslationSyncStatus, string> = {
  source: "border-sky-300 bg-sky-50 text-sky-800",
  complete: "border-emerald-300 bg-emerald-50 text-emerald-800",
  possibly_stale: "border-amber-300 bg-amber-50 text-amber-900",
  missing_content: "border-orange-300 bg-orange-50 text-orange-800",
  missing_slug: "border-red-300 bg-red-50 text-red-800",
  disabled: "border-slate-300 bg-slate-100 text-slate-600"
};

export function BlogMultilingualStatusOverview({
  value,
  enabledLocales,
  activeLocale,
  sourceLocale = "zh",
  translationUpdatedAt,
  published = false,
  onLocaleSelect
}: {
  value: Record<Locale, Omit<BlogSeoQualityInput, "locale">>;
  enabledLocales?: Locale[];
  activeLocale: Locale;
  sourceLocale?: Locale;
  translationUpdatedAt?: Partial<Record<Locale, Date | string | null>>;
  published?: boolean;
  onLocaleSelect: (locale: Locale) => void;
}) {
  const items = getBlogMultilingualStatusItems(value, enabledLocales, {
    sourceLocale,
    updatedAtByLocale: translationUpdatedAt,
    buildPublicPath: buildBlogPublicPath
  });
  const enabledItems = items.filter((item) => !item.disabled);
  const completeCount = enabledItems.filter((item) => item.syncStatus === "complete" || item.syncStatus === "source").length;
  const staleCount = enabledItems.filter((item) => item.syncStatus === "possibly_stale").length;
  const missingCount = enabledItems.filter((item) => item.syncStatus === "missing_content" || item.syncStatus === "missing_slug").length;
  const canDetectStale = Boolean(translationUpdatedAt?.[sourceLocale]);

  return (
    <section className="space-y-4 rounded-md border bg-card p-5">
      <div>
        <h2 className="text-lg font-semibold">多语言同步状态</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          基于当前表单内容和已保存翻译更新时间实时检查，不会自动保存、覆盖 slug、创建 301 或调用 AI。
        </p>
      </div>

      <div className="rounded-md border bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
        启用语言：{completeCount}/{enabledItems.length} 已同步或作为主语言；{staleCount} 个可能需要同步；{missingCount} 个缺失内容或 slug。禁用语言仅保留内容，不计入提醒。
        {canDetectStale ? null : <span className="mt-1 block">新文章保存前无法基于更新时间判断过期状态。</span>}
      </div>

      <div className="grid gap-2">
        {items.map((item) => {
          const active = activeLocale === item.locale;
          return (
            <div
              key={item.locale}
              className={[
                "flex min-w-0 items-center justify-between gap-3 rounded-md border p-3 text-sm transition hover:bg-muted/60",
                active ? "border-primary bg-primary/5 shadow-sm" : "bg-background"
              ].join(" ")}
            >
              <button type="button" onClick={() => onLocaleSelect(item.locale)} className="min-w-0 flex-1 text-left">
                <span className="block truncate font-semibold">{localeLabels[item.locale]}</span>
                <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                  {item.syncMessage}
                </span>
                <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span>SEO {item.disabled ? "-" : item.scoreLabel}</span>
                </span>
              </button>
              <span className="flex shrink-0 flex-col items-end gap-1">
                <span className={`rounded-full border px-2 py-1 text-xs font-semibold ${syncStatusClasses[item.syncStatus]}`}>
                  {syncStatusLabels[item.syncStatus]}
                </span>
                <span className={`rounded-full border px-2 py-1 text-[11px] font-semibold ${item.disabled ? "border-slate-300 bg-slate-100 text-slate-600" : statusClasses[item.status]}`}>
                  SEO {item.disabled ? "Disabled" : statusLabels[item.status]}
                </span>
                <button
                  type="button"
                  onClick={() => onLocaleSelect(item.locale)}
                  className="text-xs font-medium text-primary underline-offset-2 hover:underline"
                >
                  编辑
                </button>
                {published && item.publicPath ? (
                  <Link
                    href={item.publicPath}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-medium text-primary underline-offset-2 hover:underline"
                  >
                    查看前台
                  </Link>
                ) : null}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
