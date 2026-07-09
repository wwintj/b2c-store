"use client";

import type { Locale } from "@/i18n/routing";
import type { BlogSeoQualityInput } from "@/lib/blog-seo-quality";
import { getBlogMultilingualStatusItems, type BlogMultilingualStatus } from "@/lib/blog-multilingual-status";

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

const statusClasses: Record<BlogMultilingualStatus, string> = {
  missing: "border-slate-300 bg-slate-50 text-slate-600",
  partial: "border-orange-300 bg-orange-50 text-orange-800",
  needs_seo: "border-amber-300 bg-amber-50 text-amber-900",
  complete: "border-emerald-300 bg-emerald-50 text-emerald-800"
};

export function BlogMultilingualStatusOverview({
  value,
  enabledLocales,
  activeLocale,
  onLocaleSelect
}: {
  value: Record<Locale, Omit<BlogSeoQualityInput, "locale">>;
  enabledLocales?: Locale[];
  activeLocale: Locale;
  onLocaleSelect: (locale: Locale) => void;
}) {
  const items = getBlogMultilingualStatusItems(value, enabledLocales);
  const enabledItems = items.filter((item) => !item.disabled);
  const completeCount = enabledItems.filter((item) => item.status === "complete").length;
  const needsAttentionCount = enabledItems.filter((item) => item.status !== "complete").length;

  return (
    <section className="space-y-4 rounded-md border bg-card p-5">
      <div>
        <h2 className="text-lg font-semibold">多语言完成度总览</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          基于当前表单内容实时检查，不会自动保存、发布或调用 AI。
        </p>
      </div>

      <div className="rounded-md border bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
        启用语言：{completeCount}/{enabledItems.length} 完整；{needsAttentionCount} 个需要关注。禁用语言仅保留内容，不计入提醒。
      </div>

      <div className="grid gap-2">
        {items.map((item) => {
          const active = activeLocale === item.locale;
          return (
            <button
              key={item.locale}
              type="button"
              onClick={() => onLocaleSelect(item.locale)}
              className={[
                "flex min-w-0 items-center justify-between gap-3 rounded-md border p-3 text-left text-sm transition hover:bg-muted/60",
                active ? "border-primary bg-primary/5 shadow-sm" : "bg-background"
              ].join(" ")}
            >
              <span className="min-w-0">
                <span className="block truncate font-semibold">{localeLabels[item.locale]}</span>
                <span className="mt-1 block text-xs text-muted-foreground">
                  {item.disabled ? "Disabled · 前台不显示" : `SEO ${item.scoreLabel}`}
                </span>
              </span>
              <span className={`shrink-0 rounded-full border px-2 py-1 text-xs font-semibold ${item.disabled ? "border-slate-300 bg-slate-100 text-slate-600" : statusClasses[item.status]}`}>
                {item.disabled ? "Disabled" : statusLabels[item.status]}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
