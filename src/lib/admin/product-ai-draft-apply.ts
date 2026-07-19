import type { Locale } from "@/i18n/routing";
import type { ProductLocalizationDraft } from "@/lib/ai/deepseek-product-localization";
import {
  normalizeProductLocalizedSlug,
  productLocalizedSlugError
} from "@/lib/product-localized-seo";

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

export type ProductAiDraftApplicationResult = {
  values: Record<Locale, ProductLocalizedContentValue>;
  changed: boolean;
  overwritesContent: boolean;
  overwritesSeo: boolean;
  overwritesSlug: boolean;
  slugErrors: Partial<Record<Locale, string>>;
};

function hasText(value: string) {
  return value.trim().length > 0;
}

function applyTextField({
  current,
  generated,
  enabled,
  overwrite
}: {
  current: string;
  generated: string;
  enabled: boolean;
  overwrite: boolean;
}) {
  if (!enabled || !hasText(generated)) {
    return { value: current, changed: false, overwritten: false };
  }
  if (hasText(current) && !overwrite) {
    return { value: current, changed: false, overwritten: false };
  }
  return {
    value: generated,
    changed: generated !== current,
    overwritten: hasText(current) && generated !== current
  };
}

export function prepareProductAiLocalizationDraftApplication(
  current: Record<Locale, ProductLocalizedContentValue>,
  draft: ProductLocalizationDraft,
  options: ProductAiApplyOptions
): ProductAiDraftApplicationResult {
  const next = { ...current };
  const slugErrors: Partial<Record<Locale, string>> = {};
  let changed = false;
  let overwritesContent = false;
  let overwritesSeo = false;
  let overwritesSlug = false;
  const appliesContent = options.mode !== "seo";
  const appliesSeo = options.mode !== "content";

  for (const translation of draft.translations) {
    const value = current[translation.locale];
    const name = applyTextField({ current: value.name, generated: translation.name, enabled: appliesContent, overwrite: options.overwriteContent });
    const shortDescription = applyTextField({ current: value.shortDescription, generated: translation.shortDescription, enabled: appliesContent, overwrite: options.overwriteContent });
    const description = applyTextField({ current: value.description, generated: translation.description, enabled: appliesContent, overwrite: options.overwriteContent });
    const seoTitle = applyTextField({ current: value.seoTitle, generated: translation.seoTitle, enabled: appliesSeo, overwrite: options.overwriteSeo });
    const metaDescription = applyTextField({ current: value.metaDescription, generated: translation.metaDescription, enabled: appliesSeo, overwrite: options.overwriteSeo });
    const focusKeyword = applyTextField({ current: value.focusKeyword, generated: translation.focusKeyword, enabled: appliesSeo, overwrite: options.overwriteSeo });
    const generatedTags = translation.seoTags.map((tag) => tag.trim()).filter(Boolean).join(", ");
    const seoTags = applyTextField({ current: value.seoTags, generated: generatedTags, enabled: appliesSeo, overwrite: options.overwriteSeo });

    let slug = { value: value.slug, changed: false, overwritten: false };
    const shouldAttemptSlug = appliesSeo && hasText(translation.slug) && (!hasText(value.slug) || options.overwriteSeo);
    if (shouldAttemptSlug) {
      const normalizedSlug = normalizeProductLocalizedSlug(translation.slug);
      const slugError = productLocalizedSlugError(normalizedSlug);
      if (slugError) {
        slugErrors[translation.locale] = slugError;
      } else {
        slug = applyTextField({ current: value.slug, generated: normalizedSlug, enabled: true, overwrite: options.overwriteSeo });
      }
    }

    const fields = [name, shortDescription, description, slug, seoTitle, metaDescription, focusKeyword, seoTags];
    changed = changed || fields.some((field) => field.changed);
    overwritesContent = overwritesContent || name.overwritten || shortDescription.overwritten || description.overwritten;
    overwritesSeo = overwritesSeo || slug.overwritten || seoTitle.overwritten || metaDescription.overwritten || focusKeyword.overwritten || seoTags.overwritten;
    overwritesSlug = overwritesSlug || slug.overwritten;

    next[translation.locale] = {
      name: name.value,
      shortDescription: shortDescription.value,
      description: description.value,
      slug: slug.value,
      seoTitle: seoTitle.value,
      metaDescription: metaDescription.value,
      focusKeyword: focusKeyword.value,
      seoTags: seoTags.value
    };
  }

  return { values: next, changed, overwritesContent, overwritesSeo, overwritesSlug, slugErrors };
}

export function applyProductAiLocalizationDraft(
  current: Record<Locale, ProductLocalizedContentValue>,
  draft: ProductLocalizationDraft,
  options: ProductAiApplyOptions
) {
  return prepareProductAiLocalizationDraftApplication(current, draft, options).values;
}
