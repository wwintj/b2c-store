import type { Locale } from "@/i18n/routing";
import type { ProductLocalizationDraft } from "@/lib/ai/deepseek-product-localization";

export type ProductLocalizedContentValue = {
  name: string;
  shortDescription: string;
  description: string;
  slug: string;
  seoTitle: string;
  metaDescription: string;
  focusKeyword: string;
  seoTags: string;
};

export type ProductAiApplyOptions = {
  mode: "content" | "seo" | "all";
  overwriteContent: boolean;
  overwriteSeo: boolean;
};

export function applyProductAiLocalizationDraft(
  current: Record<Locale, ProductLocalizedContentValue>,
  draft: ProductLocalizationDraft,
  options: ProductAiApplyOptions
) {
  const next = { ...current };
  const shouldFillContent = (value: string) => options.overwriteContent || !value.trim();
  const shouldFillSeo = (value: string) => options.overwriteSeo || !value.trim();

  for (const translation of draft.translations) {
    const value = next[translation.locale];
    next[translation.locale] = {
      name: options.mode !== "seo" && shouldFillContent(value.name) ? translation.name : value.name,
      shortDescription: options.mode !== "seo" && shouldFillContent(value.shortDescription) ? translation.shortDescription : value.shortDescription,
      description: options.mode !== "seo" && shouldFillContent(value.description) ? translation.description : value.description,
      slug: options.mode !== "content" && shouldFillSeo(value.slug) ? translation.slug : value.slug,
      seoTitle: options.mode !== "content" && shouldFillSeo(value.seoTitle) ? translation.seoTitle : value.seoTitle,
      metaDescription: options.mode !== "content" && shouldFillSeo(value.metaDescription) ? translation.metaDescription : value.metaDescription,
      focusKeyword: options.mode !== "content" && shouldFillSeo(value.focusKeyword) ? translation.focusKeyword : value.focusKeyword,
      seoTags: options.mode !== "content" && shouldFillSeo(value.seoTags) ? translation.seoTags.join(", ") : value.seoTags
    };
  }

  return next;
}
