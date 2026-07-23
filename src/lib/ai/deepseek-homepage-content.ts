import { routing, type Locale } from "@/i18n/routing";
import {
  homepageContentFieldLimits,
  homepageContentFields,
  type HomepageContentLocale,
  type HomepageContentSettings
} from "@/lib/homepage-content";
import {
  requestDeepSeekContent,
  type ProductLocalizationProviderOptions
} from "@/lib/ai/deepseek-product-localization";
import { ProductLocalizationError } from "@/lib/ai/product-localization-result";
import type { HomepageSeoLocaleSettings } from "@/lib/seo/seo-settings";
import type { AiLocalizationSettings } from "@/lib/settings/ai-localization-settings";

const localeNames: Record<Locale, string> = {
  zh: "Simplified Chinese",
  en: "English",
  es: "Spanish",
  fr: "French",
  ru: "Russian",
  ar: "Arabic"
};

export type HomepageContentAiDraft = {
  locales: Partial<Record<Locale, HomepageContentLocale>>;
};

export type HomepageContentAiContext = {
  siteName: string;
  defaultSeoTitle: string;
  defaultSeoDescription: string;
  homepageSeo: Record<Locale, HomepageSeoLocaleSettings>;
  currentLocales: Record<Locale, HomepageContentLocale>;
  storedSettings: HomepageContentSettings;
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

function invalidSchema(message: string): never {
  throw new ProductLocalizationError({
    code: "PROVIDER_INVALID_SCHEMA",
    message,
    stage: "normalize"
  });
}

function extractJson(text: string) {
  const trimmed = text.trim();
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) return trimmed;
  return trimmed.match(/\{[\s\S]*\}/)?.[0] || "";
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

function normalizeLocale(value: unknown, locale: Locale): HomepageContentLocale {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    invalidSchema(`AI 返回结果缺少 ${localeNames[locale]} 首页内容草稿。`);
  }
  const record = value as Record<string, unknown>;
  const localeDraft = {} as HomepageContentLocale;
  for (const field of homepageContentFields) {
    if (!Object.prototype.hasOwnProperty.call(record, field) || typeof record[field] !== "string") {
      invalidSchema(`AI 返回的 ${localeNames[locale]} 草稿缺少 ${field} 字段。`);
    }
    localeDraft[field] = limitText(safeString(record[field]), homepageContentFieldLimits[field]);
  }
  return localeDraft;
}

export function normalizeHomepageContentAllLocalesDraft(raw: unknown): HomepageContentAiDraft {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    invalidSchema("AI 返回结果不是有效的对象结构，请重新生成。");
  }
  const localesValue = (raw as Record<string, unknown>).locales;
  if (!localesValue || typeof localesValue !== "object" || Array.isArray(localesValue)) {
    invalidSchema("AI 返回结果缺少首页多语言内容草稿。");
  }
  const localesRecord = localesValue as Record<string, unknown>;
  return {
    locales: Object.fromEntries(
      routing.locales.map((locale) => [locale, normalizeLocale(localesRecord[locale], locale)])
    ) as Record<Locale, HomepageContentLocale>
  };
}

export function normalizeHomepageContentLocaleDraft(
  raw: unknown,
  targetLocale: Locale
): HomepageContentAiDraft {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    invalidSchema("AI 返回结果不是有效的对象结构，请重新生成。");
  }
  const record = raw as Record<string, unknown>;
  if (safeString(record.locale) !== targetLocale) {
    invalidSchema(`AI 返回的语言与目标语言 ${localeNames[targetLocale]} 不一致。`);
  }
  return {
    locales: {
      [targetLocale]: normalizeLocale(record, targetLocale)
    }
  };
}

function localeShape(locale?: Locale) {
  const fields = homepageContentFields.map((field) => `"${field}":""`).join(",");
  return locale ? `{"locale":"${locale}",${fields}}` : `{${fields}}`;
}

export function buildHomepageContentAiPrompt(
  context: HomepageContentAiContext,
  mode: "all_locales" | "single_locale",
  targetLocale?: Locale
) {
  const outputShape = mode === "all_locales"
    ? `{"locales":{${routing.locales.map((locale) => `"${locale}":${localeShape()}`).join(",")}}}`
    : localeShape(targetLocale);

  return `You are a multilingual homepage copywriter for a single-merchant international storefront.

Task: ${mode === "all_locales"
    ? `Create coherent homepage content drafts for all six locales using ${localeNames[context.sourceLocale]} (${context.sourceLocale}) as the semantic source.`
    : `Improve only ${localeNames[targetLocale!]} (${targetLocale}) using the selected source language and factual site context.`}

Required JSON shape:
${outputShape}

Rules:
- Every requested locale must include every required field exactly as shown.
- Write natural local language, not literal translation.
- Keep the same facts and brand positioning across languages.
- Do not invent products, features, certifications, prices, company size, customer counts, guarantees, delivery promises, or service capabilities.
- Preserve brand names, product names, and fixed terminology from the glossary.
- Keep hero titles concise and descriptions useful without keyword stuffing.
- Keep button labels short and natural.
- Do not claim featured products, articles, or services exist; use neutral section headings.
- Use natural Simplified Chinese, Arabic, Russian, Spanish, French, and English respectively.
- Do not output Markdown, HTML, links, image URLs, SEO fields, canonical URLs, robots directives, section switches, product selections, or explanations.
- Return JSON only.

Enabled storefront locales:
${context.enabledLocales.join(", ")}

Site context:
${JSON.stringify({
    siteName: context.siteName,
    defaultSeo: {
      title: context.defaultSeoTitle,
      description: context.defaultSeoDescription
    },
    homepageSeo: context.homepageSeo,
    sourceLocale: context.sourceLocale,
    currentHomepageContent: context.currentLocales,
    legacyHomepageContent: context.storedSettings.legacy,
    homepageSections: context.storedSettings.sections,
    additionalInstructions: context.additionalInstructions || "(none)"
  }, null, 2)}
`;
}

export async function generateDeepSeekHomepageContentDraft(
  settings: AiLocalizationSettings,
  context: HomepageContentAiContext,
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
    context.defaultSeoTitle,
    context.defaultSeoDescription,
    ...homepageContentFields.map((field) => source[field]),
    ...Object.values(context.storedSettings.legacy),
    context.additionalInstructions
  ].map(safeString).join("");
  if (!groundingText) {
    throw new ProductLocalizationError({
      code: "SERVER_ACTION_FAILED",
      message: "首页源内容不足，请先填写站点名称、首页文案或补充品牌定位。",
      stage: "input"
    });
  }

  const content = await requestDeepSeekContent(settings, {
    messages: [
      {
        role: "system",
        content: "Return strict JSON only for localized storefront homepage copy. Never generate URLs, SEO fields, or configuration."
      },
      {
        role: "user",
        content: `${buildHomepageContentAiPrompt(context, mode, targetLocale)}

Glossary / terminology:
${settings.deepseek.glossary || "(none)"}`
      }
    ],
    temperature: 0.35,
    maxTokens: mode === "all_locales" ? 9000 : 1800,
    timeoutMs: options.timeoutMs,
    trace: options.trace
  });

  const parsed = parseProviderJson(content);
  options.trace?.stage("provider:parse:done");
  const draft = mode === "all_locales"
    ? normalizeHomepageContentAllLocalesDraft(parsed)
    : normalizeHomepageContentLocaleDraft(parsed, targetLocale!);
  options.trace?.stage("normalize:done");
  return draft;
}
