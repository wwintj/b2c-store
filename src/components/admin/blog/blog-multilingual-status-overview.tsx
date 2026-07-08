"use client";

import { routing, type Locale } from "@/i18n/routing";
import { analyzeBlogSeoQuality, type BlogSeoQualityInput } from "@/lib/blog-seo-quality";

const localeLabels: Record<Locale, string> = {
  zh: "ZH 中文",
  en: "EN English",
  es: "ES Español",
  fr: "FR Français",
  ru: "RU Русский",
  ar: "AR العربية"
};

type OverviewStatus = "missing" | "partial" | "needs_seo" | "complete";

const statusLabels: Record<OverviewStatus, string> = {
  missing: "Missing",
  partial: "Partial",
  needs_seo: "Needs SEO",
  complete: "Complete"
};

const statusClasses: Record<OverviewStatus, string> = {
  missing: "border-slate-300 bg-slate-50 text-slate-600",
  partial: "border-orange-300 bg-orange-50 text-orange-800",
  needs_seo: "border-amber-300 bg-amber-50 text-amber-900",
  complete: "border-emerald-300 bg-emerald-50 text-emerald-800"
};

export function BlogMultilingualStatusOverview({
  value,
  activeLocale,
  onLocaleSelect
}: {
  value: Record<Locale, Omit<BlogSeoQualityInput, "locale">>;
  activeLocale: Locale;
  onLocaleSelect: (locale: Locale) => void;
}) {
  const items = routing.locales.map((locale) => {
    const input = value[locale];
    const quality = analyzeBlogSeoQuality({ locale, ...input });
    const hasBasics = Boolean(input.title.trim() && input.content.trim());
    const hasCoreSeo = Boolean(input.slug.trim() && input.seoTitle.trim() && input.focusKeyword.trim() && input.metaDescription.trim());
    const status: OverviewStatus = !hasBasics
      ? "missing"
      : !hasCoreSeo
        ? "partial"
        : quality.status === "good"
          ? "complete"
          : "needs_seo";

    return {
      locale,
      quality,
      scoreLabel: hasBasics ? `${quality.score}` : "-",
      status
    };
  });

  return (
    <section className="space-y-4 rounded-md border bg-card p-5">
      <div>
        <h2 className="text-lg font-semibold">多语言完成度总览</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          基于当前表单内容实时检查，不会自动保存、发布或调用 AI。
        </p>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-3">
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
                <span className="mt-1 block text-xs text-muted-foreground">SEO {item.scoreLabel}</span>
              </span>
              <span className={`shrink-0 rounded-full border px-2 py-1 text-xs font-semibold ${statusClasses[item.status]}`}>
                {statusLabels[item.status]}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
