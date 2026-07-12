import { routing, type Locale } from "@/i18n/routing";
import { analyzeBlogSeoQuality, type BlogSeoQualityInput, type BlogSeoQualityResult } from "@/lib/blog-seo-quality";

export type BlogMultilingualStatus = "missing" | "partial" | "needs_seo" | "complete";
export type BlogTranslationSyncStatus =
  | "source"
  | "complete"
  | "possibly_stale"
  | "missing_content"
  | "missing_slug"
  | "disabled";

export type BlogMultilingualStatusItem = {
  locale: Locale;
  quality: BlogSeoQualityResult;
  scoreLabel: string;
  status: BlogMultilingualStatus;
  syncStatus: BlogTranslationSyncStatus;
  syncMessage: string;
  disabled: boolean;
  publicPath: string;
};

type UpdatedAtValue = Date | string | null | undefined;

function timestamp(value: UpdatedAtValue) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  const time = date.getTime();
  return Number.isFinite(time) ? time : null;
}

function getSyncStatus({
  locale,
  sourceLocale,
  input,
  disabled,
  updatedAtByLocale
}: {
  locale: Locale;
  sourceLocale: Locale;
  input: Omit<BlogSeoQualityInput, "locale">;
  disabled: boolean;
  updatedAtByLocale?: Partial<Record<Locale, UpdatedAtValue>>;
}): { syncStatus: BlogTranslationSyncStatus; syncMessage: string } {
  if (disabled) {
    return {
      syncStatus: "disabled",
      syncMessage: "该语言当前未启用，前台不会显示此语言内容。"
    };
  }

  if (locale === sourceLocale) {
    return {
      syncStatus: "source",
      syncMessage: "当前主语言 / 源内容。"
    };
  }

  const hasTitle = Boolean(input.title.trim());
  const hasContent = Boolean(input.content.trim());
  if (!hasTitle || !hasContent) {
    return {
      syncStatus: "missing_content",
      syncMessage: "该语言缺少标题或正文，建议使用 AI 生成。"
    };
  }

  if (!input.slug.trim()) {
    return {
      syncStatus: "missing_slug",
      syncMessage: "该语言缺少 slug，前台详情页和 SEO URL 可能不可用。"
    };
  }

  const sourceUpdatedAt = timestamp(updatedAtByLocale?.[sourceLocale]);
  const targetUpdatedAt = timestamp(updatedAtByLocale?.[locale]);
  if (sourceUpdatedAt && targetUpdatedAt && targetUpdatedAt < sourceUpdatedAt) {
    return {
      syncStatus: "possibly_stale",
      syncMessage: "主语言内容更新时间晚于该语言，建议检查或重新生成。"
    };
  }

  return {
    syncStatus: "complete",
    syncMessage: "该语言内容完整。"
  };
}

export function getBlogMultilingualStatusItems(
  value: Record<Locale, Omit<BlogSeoQualityInput, "locale">>,
  enabledLocales: Locale[] = [...routing.locales],
  {
    sourceLocale = "zh",
    updatedAtByLocale,
    buildPublicPath
  }: {
    sourceLocale?: Locale;
    updatedAtByLocale?: Partial<Record<Locale, UpdatedAtValue>>;
    buildPublicPath?: (locale: Locale, slug: string) => string;
  } = {}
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
    const disabled = !enabledLocales.includes(locale);
    const { syncStatus, syncMessage } = getSyncStatus({
      locale,
      sourceLocale,
      input,
      disabled,
      updatedAtByLocale
    });

    return {
      locale,
      quality,
      scoreLabel: hasBasics ? `${quality.score}` : "-",
      status,
      syncStatus,
      syncMessage,
      disabled,
      publicPath: !disabled && hasBasics && input.slug.trim() && buildPublicPath
        ? buildPublicPath(locale, input.slug)
        : ""
    };
  });
}
