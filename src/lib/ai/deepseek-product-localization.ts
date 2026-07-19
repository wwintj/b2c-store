import type { Locale } from "@/i18n/routing";
import { routing } from "@/i18n/routing";
import type { AiLocalizationSettings } from "@/lib/settings/ai-localization-settings";
import {
  normalizeProductLocalizedSlug,
  parseProductSeoTags,
  productLocalizedSlugError
} from "@/lib/product-localized-seo";

export type ProductLocalizationInput = {
  sourceLocale: Locale;
  productType: string;
  source: {
    name: string;
    shortDescription: string;
    description: string;
  };
};

export type ProductLocaleDraft = {
  locale: Locale;
  name: string;
  shortDescription: string;
  description: string;
  slug: string;
  seoTitle: string;
  metaDescription: string;
  focusKeyword: string;
  seoTags: string[];
};

export type ProductImageAltSuggestion = {
  locale: Locale;
  alt: string;
};

export type ProductLocalizationDraft = {
  translations: ProductLocaleDraft[];
  imageAltSuggestions: ProductImageAltSuggestion[];
};

const localeNames: Record<Locale, string> = {
  zh: "Chinese",
  en: "English",
  es: "Spanish",
  fr: "French",
  ru: "Russian",
  ar: "Arabic"
};

const maxNameLength = 180;
const maxShortDescriptionLength = 600;
const maxDescriptionLength = 12_000;
const maxSeoTitleLength = 90;
const maxSeoDescriptionLength = 180;
const maxFocusKeywordLength = 80;
const maxAltLength = 180;

function safeString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function limitText(value: string, maxLength: number) {
  return Array.from(value).slice(0, maxLength).join("").trim();
}

function extractJson(text: string) {
  const trimmed = text.trim();
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) return trimmed;
  const match = trimmed.match(/\{[\s\S]*\}/);
  return match?.[0] || "";
}

function fallbackAltSuggestion(translation: ProductLocaleDraft): ProductImageAltSuggestion {
  return {
    locale: translation.locale,
    alt: limitText(translation.name, maxAltLength)
  };
}

function normalizeTranslations(value: unknown) {
  if (!Array.isArray(value)) {
    throw new Error("AI response is missing product translations.");
  }

  const byLocale = new Map<Locale, ProductLocaleDraft>();

  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const record = item as Record<string, unknown>;
    const locale = safeString(record.locale);
    if (!routing.locales.includes(locale as Locale)) continue;

    const name = limitText(safeString(record.name), maxNameLength);
    const shortDescription = limitText(safeString(record.shortDescription), maxShortDescriptionLength);
    const description = limitText(safeString(record.description), maxDescriptionLength);
    const slug = normalizeProductLocalizedSlug(safeString(record.slug));
    const seoTitle = limitText(safeString(record.seoTitle) || name, maxSeoTitleLength);
    const metaDescription = limitText(
      safeString(record.metaDescription) || shortDescription || description.replace(/[#*_`>|-]/g, " "),
      maxSeoDescriptionLength
    );
    const focusKeyword = limitText(safeString(record.focusKeyword) || name, maxFocusKeywordLength);
    const seoTags = parseProductSeoTags(record.seoTags);
    if (!name || !description) continue;
    const slugError = productLocalizedSlugError(slug);
    if (slugError) {
      throw new Error(`AI response contains an invalid ${locale} product slug: ${slugError}`);
    }

    byLocale.set(locale as Locale, {
      locale: locale as Locale,
      name,
      shortDescription,
      description,
      slug,
      seoTitle,
      metaDescription,
      focusKeyword,
      seoTags
    });
  }

  const missingLocale = routing.locales.find((locale) => !byLocale.has(locale));
  if (missingLocale) {
    throw new Error(`AI response is missing ${missingLocale} product content.`);
  }

  return routing.locales.map((locale) => byLocale.get(locale)!);
}

function normalizeImageAltSuggestions(value: unknown, translations: ProductLocaleDraft[]) {
  const fallbacks = new Map(translations.map((translation) => [translation.locale, fallbackAltSuggestion(translation)]));
  if (!Array.isArray(value)) return translations.map((translation) => fallbacks.get(translation.locale)!);

  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const record = item as Record<string, unknown>;
    const locale = safeString(record.locale);
    if (!routing.locales.includes(locale as Locale)) continue;

    const fallback = fallbacks.get(locale as Locale);
    if (!fallback) continue;

    fallbacks.set(locale as Locale, {
      locale: locale as Locale,
      alt: limitText(safeString(record.alt) || fallback.alt, maxAltLength)
    });
  }

  return routing.locales.map((locale) => fallbacks.get(locale)!);
}

export function normalizeProductLocalizationDraft(raw: unknown): ProductLocalizationDraft {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("AI returned an invalid JSON object.");
  }

  const record = raw as Record<string, unknown>;
  const translations = normalizeTranslations(record.translations);

  return {
    translations,
    imageAltSuggestions: normalizeImageAltSuggestions(record.imageAltSuggestions, translations)
  };
}

function buildPrompt(input: ProductLocalizationInput, glossary: string) {
  const source = localeNames[input.sourceLocale];

  return `You are an expert ecommerce product localizer for a single-merchant B2C/B2B storefront.

Create multilingual product copy from ${source} (${input.sourceLocale}) for these locales:
${routing.locales.map((locale) => `- ${locale}: ${localeNames[locale]}`).join("\n")}

Return valid JSON only. Do not wrap the JSON in Markdown.

Required JSON schema:
{
  "translations": [
    { "locale": "en", "name": "", "shortDescription": "", "description": "", "slug": "", "seoTitle": "", "metaDescription": "", "focusKeyword": "", "seoTags": [] },
    { "locale": "zh", "name": "", "shortDescription": "", "description": "", "slug": "", "seoTitle": "", "metaDescription": "", "focusKeyword": "", "seoTags": [] },
    { "locale": "es", "name": "", "shortDescription": "", "description": "", "slug": "", "seoTitle": "", "metaDescription": "", "focusKeyword": "", "seoTags": [] },
    { "locale": "fr", "name": "", "shortDescription": "", "description": "", "slug": "", "seoTitle": "", "metaDescription": "", "focusKeyword": "", "seoTags": [] },
    { "locale": "ru", "name": "", "shortDescription": "", "description": "", "slug": "", "seoTitle": "", "metaDescription": "", "focusKeyword": "", "seoTags": [] },
    { "locale": "ar", "name": "", "shortDescription": "", "description": "", "slug": "", "seoTitle": "", "metaDescription": "", "focusKeyword": "", "seoTags": [] }
  ],
  "imageAltSuggestions": [
    { "locale": "en", "alt": "" },
    { "locale": "zh", "alt": "" },
    { "locale": "es", "alt": "" },
    { "locale": "fr", "alt": "" },
    { "locale": "ru", "alt": "" },
    { "locale": "ar", "alt": "" }
  ]
}

Rules:
- Include every required locale exactly once in translations and imageAltSuggestions.
- English is the default storefront product name.
- Keep names concise and natural for ecommerce product pages.
- shortDescription should be a clear 1-2 sentence sales summary.
- description must be Markdown, not HTML. Use practical headings, bullet lists, and tables where useful.
- Preserve the product meaning across all locales.
- Do not invent brand claims, certifications, prices, stock, shipping promises, warranty terms, or technical specifications not implied by the source.
- For physical products, emphasize features, specifications, use cases, package contents, and support.
- For digital products, emphasize deliverables, access, usage, and support.
- For service products, emphasize scope, process, deliverables, booking, and FAQ.
- Each locale needs its own natural SEO title, meta description, single focus keyword phrase, and a short list of SEO tags.
- Localize for how customers actually search; do not translate keywords mechanically or stuff keywords.
- Every slug must be lowercase ASCII using only letters, digits, and single hyphens.
- Remove accents for Spanish and French slugs. Transliterate Chinese, Russian, and Arabic slugs naturally into concise Latin characters.
- Do not use native Chinese, Cyrillic, or Arabic characters in a slug.
- Image ALT suggestions remain recommendations only and are not applied automatically.

Glossary / terminology to preserve:
${glossary || "(none)"}

Product type:
${input.productType}

Source product:
${JSON.stringify(input.source, null, 2)}
`;
}

export async function generateDeepSeekProductLocalization(
  settings: AiLocalizationSettings,
  input: ProductLocalizationInput
): Promise<ProductLocalizationDraft> {
  if (!settings.deepseek.enabled) {
    throw new Error("AI 本地化未启用，请先到 AI 设置中配置 DeepSeek。");
  }
  if (!settings.deepseek.apiKey) {
    throw new Error("DeepSeek API Key 未配置，请先到 AI 设置中配置 API Key。");
  }
  if (!input.source.name.trim()) {
    throw new Error("请先填写源产品标题。");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60_000);
  const endpoint = `${settings.deepseek.baseUrl.replace(/\/+$/, "")}/chat/completions`;

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${settings.deepseek.apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: settings.deepseek.model,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: "You return strict JSON only for ecommerce product localization drafts."
          },
          {
            role: "user",
            content: buildPrompt(input, settings.deepseek.glossary)
          }
        ],
        temperature: 0.35
      })
    });

    const payload = await response.json().catch(() => null) as null | {
      error?: { message?: string };
      choices?: Array<{ message?: { content?: string } }>;
    };

    if (!response.ok) {
      throw new Error(payload?.error?.message || `DeepSeek request failed with HTTP ${response.status}.`);
    }

    const content = payload?.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error("DeepSeek returned an empty response.");
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(extractJson(content));
    } catch {
      throw new Error("DeepSeek did not return valid JSON.");
    }

    return normalizeProductLocalizationDraft(parsed);
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("DeepSeek request timed out. Please try again later.");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
