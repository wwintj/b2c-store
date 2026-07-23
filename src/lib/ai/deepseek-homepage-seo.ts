import { routing, type Locale } from "@/i18n/routing";
import { requestDeepSeekContent, type ProductLocalizationProviderOptions } from "@/lib/ai/deepseek-product-localization";
import { ProductLocalizationError } from "@/lib/ai/product-localization-result";
import {
  homepageSeoAiFieldLimits,
  homepageSeoAiFields,
  type HomepageSeoAiDraft,
  type HomepageSeoAiLocaleDraft
} from "@/lib/seo/homepage-seo-ai";
import type { AiLocalizationSettings } from "@/lib/settings/ai-localization-settings";
import type { HomeContentSettings, HomeSeoSettings } from "@/lib/settings/site-settings";

const localeNames: Record<Locale, string> = {
  zh: "Simplified Chinese",
  en: "English",
  es: "Spanish",
  fr: "French",
  ru: "Russian",
  ar: "Arabic"
};

export type HomepageSeoAiContext = {
  siteName: string;
  defaultTitle: string;
  defaultDescription: string;
  currentLocales: Record<Locale, HomepageSeoAiLocaleDraft>;
  legacyHomepageSeo: HomeSeoSettings;
  homeContent: HomeContentSettings;
  enabledLocales: Locale[];
  sourceLocale: Locale;
  additionalInstructions: string;
};

function safeString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function limitText(value: string, maxLength: number) {
  return Array.from(value).slice(0, maxLength).join("").trim();
}

function extractJson(text: string) {
  const trimmed = text.trim();
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) return trimmed;
  return trimmed.match(/\{[\s\S]*\}/)?.[0] || "";
}

function invalidSchema(message: string): never {
  throw new ProductLocalizationError({
    code: "PROVIDER_INVALID_SCHEMA",
    message,
    stage: "normalize"
  });
}

function normalizeLocaleFields(value: unknown, locale: Locale): HomepageSeoAiLocaleDraft {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    invalidSchema(`AI 返回结果缺少 ${localeNames[locale]} 首页 SEO 草稿。`);
  }
  const record = value as Record<string, unknown>;
  const draft = {} as HomepageSeoAiLocaleDraft;
  for (const field of homepageSeoAiFields) {
    if (!Object.prototype.hasOwnProperty.call(record, field) || typeof record[field] !== "string") {
      invalidSchema(`AI 返回的 ${localeNames[locale]} 草稿缺少 ${field} 字段。`);
    }
    draft[field] = limitText(safeString(record[field]), homepageSeoAiFieldLimits[field]);
  }
  return draft;
}

export function normalizeHomepageSeoAllLocalesDraft(raw: unknown): HomepageSeoAiDraft {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    invalidSchema("AI 返回结果不是有效的对象结构，请重新生成。");
  }
  const localesValue = (raw as Record<string, unknown>).locales;
  if (!localesValue || typeof localesValue !== "object" || Array.isArray(localesValue)) {
    invalidSchema("AI 返回结果缺少首页 SEO 多语言草稿。");
  }
  const localesRecord = localesValue as Record<string, unknown>;
  return {
    locales: Object.fromEntries(
      routing.locales.map((locale) => [locale, normalizeLocaleFields(localesRecord[locale], locale)])
    ) as Record<Locale, HomepageSeoAiLocaleDraft>
  };
}

export function normalizeHomepageSeoLocaleDraft(raw: unknown, targetLocale: Locale): HomepageSeoAiDraft {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    invalidSchema("AI 返回结果不是有效的对象结构，请重新生成。");
  }
  const record = raw as Record<string, unknown>;
  if (safeString(record.locale) !== targetLocale) {
    invalidSchema(`AI 返回的语言与目标语言 ${localeNames[targetLocale]} 不一致。`);
  }
  return {
    locales: {
      [targetLocale]: normalizeLocaleFields(record, targetLocale)
    }
  };
}

function parseProviderJson(content: string) {
  try {
    const json = extractJson(content);
    if (!json) throw new Error("empty_json");
    return JSON.parse(json) as unknown;
  } catch {
    throw new ProductLocalizationError({
      code: "PROVIDER_INVALID_JSON",
      message: "AI 返回内容不是有效 JSON，请重新生成。",
      stage: "provider:parse"
    });
  }
}

function outputRules() {
  return `Rules:
- Write natural local search copy, not literal translation.
- Do not keyword-stuff.
- Do not invent products, services, certifications, prices, customer counts, company scale, guarantees, or capabilities.
- Preserve brand names, model names, and required terminology from the glossary.
- Use natural Arabic, Russian, Spanish, French, Chinese, and English respectively.
- Keep the positioning consistent between SEO title and meta description.
- OG copy may be engaging for social sharing but must not use false or exaggerated clickbait.
- focusKeyword must contain one primary keyword phrase only.
- title: maximum 70 characters.
- focusKeyword: maximum 100 characters.
- metaDescription: maximum 180 characters.
- ogTitle: maximum 90 characters.
- ogDescription: maximum 220 characters.
- Do not generate image URLs, permalinks, canonical URLs, robots directives, hreflang, or site URLs.
- Return JSON only, with no Markdown or explanation.`;
}

export function buildHomepageSeoAiPrompt(
  context: HomepageSeoAiContext,
  mode: "all_locales" | "single_locale",
  targetLocale?: Locale
) {
  const outputShape = mode === "all_locales"
    ? `{
  "locales": {
    "zh": {"title":"","focusKeyword":"","metaDescription":"","ogTitle":"","ogDescription":""},
    "en": {"title":"","focusKeyword":"","metaDescription":"","ogTitle":"","ogDescription":""},
    "es": {"title":"","focusKeyword":"","metaDescription":"","ogTitle":"","ogDescription":""},
    "fr": {"title":"","focusKeyword":"","metaDescription":"","ogTitle":"","ogDescription":""},
    "ru": {"title":"","focusKeyword":"","metaDescription":"","ogTitle":"","ogDescription":""},
    "ar": {"title":"","focusKeyword":"","metaDescription":"","ogTitle":"","ogDescription":""}
  }
}`
    : `{"locale":"${targetLocale}","title":"","focusKeyword":"","metaDescription":"","ogTitle":"","ogDescription":""}`;

  return `You are an SEO localization specialist for a single-merchant international storefront.

Task: ${mode === "all_locales"
    ? `Create localized homepage SEO drafts for all six locales from the semantic source language ${localeNames[context.sourceLocale]} (${context.sourceLocale}).`
    : `Improve only the ${localeNames[targetLocale!]} (${targetLocale}) homepage SEO draft. Use the source language and site context as factual grounding.`}

Required JSON shape:
${outputShape}

${outputRules()}

Enabled storefront locales:
${context.enabledLocales.join(", ")}

Site context:
${JSON.stringify({
    siteName: context.siteName,
    defaultSeo: {
      title: context.defaultTitle,
      description: context.defaultDescription
    },
    sourceLocale: context.sourceLocale,
    currentHomepageSeo: context.currentLocales,
    legacyHomepageSeo: context.legacyHomepageSeo,
    homepageContent: context.homeContent,
    additionalInstructions: context.additionalInstructions || "(none)"
  }, null, 2)}
`;
}

export async function generateDeepSeekHomepageSeoDraft(
  settings: AiLocalizationSettings,
  context: HomepageSeoAiContext,
  mode: "all_locales" | "single_locale",
  targetLocale: Locale | undefined,
  options: ProductLocalizationProviderOptions = {}
) {
  if (mode === "single_locale" && !targetLocale) {
    throw new ProductLocalizationError({
      code: "SERVER_ACTION_FAILED",
      message: "请选择需要优化的语言。",
      stage: "input"
    });
  }
  const source = context.currentLocales[context.sourceLocale];
  const groundingText = [
    context.siteName,
    context.defaultTitle,
    context.defaultDescription,
    ...homepageSeoAiFields.map((field) => source[field]),
    context.legacyHomepageSeo.title,
    context.legacyHomepageSeo.description,
    context.homeContent.title,
    context.homeContent.description,
    context.homeContent.servicesTitle,
    context.homeContent.servicesDescription,
    context.additionalInstructions
  ].map(safeString).join("");
  if (!groundingText) {
    throw new ProductLocalizationError({
      code: "SERVER_ACTION_FAILED",
      message: "首页 SEO 源内容不足，请先填写站点名称、首页内容或至少一种语言的 SEO 文案。",
      stage: "input"
    });
  }

  const content = await requestDeepSeekContent(settings, {
    messages: [
      {
        role: "system",
        content: "Return strict JSON only for localized homepage SEO drafts. Never generate URLs or image fields."
      },
      {
        role: "user",
        content: `${buildHomepageSeoAiPrompt(context, mode, targetLocale)}

Glossary / terminology:
${settings.deepseek.glossary || "(none)"}`
      }
    ],
    temperature: 0.3,
    maxTokens: mode === "all_locales" ? 5000 : 1200,
    timeoutMs: options.timeoutMs,
    trace: options.trace
  });

  const parsed = parseProviderJson(content);
  options.trace?.stage("provider:parse:done");
  const draft = mode === "all_locales"
    ? normalizeHomepageSeoAllLocalesDraft(parsed)
    : normalizeHomepageSeoLocaleDraft(parsed, targetLocale!);
  options.trace?.stage("normalize:done");
  return draft;
}
