import { routing, type Locale } from "@/i18n/routing";
import { analyzeBlogSeoQuality, type BlogSeoQualityInput, type BlogSeoQualityResult } from "@/lib/blog-seo-quality";

export type BlogMultilingualStatus = "missing" | "partial" | "needs_seo" | "complete";

export type BlogMultilingualStatusItem = {
  locale: Locale;
  quality: BlogSeoQualityResult;
  scoreLabel: string;
  status: BlogMultilingualStatus;
  disabled: boolean;
};

export function getBlogMultilingualStatusItems(
  value: Record<Locale, Omit<BlogSeoQualityInput, "locale">>,
  enabledLocales: Locale[] = [...routing.locales]
) {
  return routing.locales.map((locale) => {
    const input = value[locale];
    const quality = analyzeBlogSeoQuality({ locale, ...input });
    const hasBasics = Boolean(input.title.trim() && input.content.trim());
    const hasCoreSeo = Boolean(input.slug.trim() && input.seoTitle.trim() && input.focusKeyword.trim() && input.metaDescription.trim());
    const status: BlogMultilingualStatus = !hasBasics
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
      status,
      disabled: !enabledLocales.includes(locale)
    };
  });
}
