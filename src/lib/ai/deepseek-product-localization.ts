import type { Locale } from "@/i18n/routing";
import { routing } from "@/i18n/routing";
import type { AiLocalizationSettings } from "@/lib/settings/ai-localization-settings";
import type { ProductLocalizationTrace } from "@/lib/ai/product-localization-diagnostics";
import { ProductLocalizationError } from "@/lib/ai/product-localization-result";
import {
  normalizeProductLocalizedSlug,
  parseProductSeoTags,
  productLocalizedSlugError
} from "@/lib/product-localized-seo";
import { normalizeMediaSeoEntry, type MediaLocalizedSeoEntry } from "@/lib/media-localized-seo";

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

export type MediaSeoLocalizationDraft = {
  translations: Array<{ locale: Locale; seo: MediaLocalizedSeoEntry }>;
};

const localeNames: Record<Locale, string> = {
  zh: "Chinese",
  en: "English",
  es: "Spanish",
  fr: "French",
  ru: "Russian",
  ar: "Arabic"
};

const localeLabels: Record<Locale, string> = {
  zh: "中文",
  en: "英语",
  es: "西班牙语",
  fr: "法语",
  ru: "俄语",
  ar: "阿拉伯语"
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

function invalidSchema(message: string): never {
  throw new ProductLocalizationError({
    code: "PROVIDER_INVALID_SCHEMA",
    message,
    stage: "normalize"
  });
}

function normalizeTranslations(value: unknown, trace?: ProductLocalizationTrace) {
  if (!Array.isArray(value)) {
    invalidSchema("AI 返回结果缺少产品多语言内容，请重新生成。");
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
    const generatedSlug = normalizeProductLocalizedSlug(safeString(record.slug));
    const titleSlug = normalizeProductLocalizedSlug(name);
    const slug = generatedSlug || titleSlug || `${locale}-product`;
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
      invalidSchema(`AI 返回的${localeLabels[locale as Locale]} Slug 无法修复，请重新生成。`);
    }
    if (!generatedSlug) {
      trace?.warn("normalize:warning", { warningCode: "slug_fallback", locale });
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
      seoTags: seoTags.length ? seoTags : [focusKeyword]
    });
  }

  const missingLocale = routing.locales.find((locale) => !byLocale.has(locale));
  if (missingLocale) {
    invalidSchema(`AI 返回结果缺少${localeLabels[missingLocale]}内容，请重新生成。`);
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

export function normalizeProductLocalizationDraft(raw: unknown, trace?: ProductLocalizationTrace): ProductLocalizationDraft {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    invalidSchema("AI 返回结果不是有效的对象结构，请重新生成。");
  }

  const record = raw as Record<string, unknown>;
  const translations = normalizeTranslations(record.translations, trace);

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
  input: ProductLocalizationInput,
  options: ProductLocalizationProviderOptions = {}
): Promise<ProductLocalizationDraft> {
  if (!input.source.name.trim()) {
    throw new ProductLocalizationError({
      code: "SERVER_ACTION_FAILED",
      message: "请先填写源产品标题。",
      stage: "input"
    });
  }

  const content = await requestDeepSeekContent(settings, {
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
    temperature: 0.35,
    timeoutMs: options.timeoutMs,
    trace: options.trace
  });

  let parsed: unknown;
  try {
    const json = extractJson(content);
    if (!json) throw new Error("empty_json");
    parsed = JSON.parse(json);
  } catch {
    throw new ProductLocalizationError({
      code: "PROVIDER_INVALID_JSON",
      message: "AI 返回内容格式不正确，请重新生成。",
      stage: "provider:parse"
    });
  }
  options.trace?.stage("provider:parse:done");

  const draft = normalizeProductLocalizationDraft(parsed, options.trace);
  options.trace?.stage("normalize:done");
  return draft;
}

export async function generateDeepSeekMediaSeoLocalization(
  settings: AiLocalizationSettings,
  input: { sourceLocale: Locale; source: MediaLocalizedSeoEntry; targetLocales: Locale[] },
  options: ProductLocalizationProviderOptions = {}
): Promise<MediaSeoLocalizationDraft> {
  if (!input.source.alt && !input.source.description) {
    throw new ProductLocalizationError({
      code: "SERVER_ACTION_FAILED",
      message: "请先填写至少一种语言的图片 ALT 或 Description。",
      stage: "input"
    });
  }

  const targetLocales = Array.from(new Set(input.targetLocales.filter((locale) => locale !== input.sourceLocale)));
  const content = await requestDeepSeekContent(settings, {
    messages: [
      {
        role: "system",
        content: "You return strict JSON only. Translate image SEO text without inventing objects, people, features, or scenes that are not present in the source."
      },
      {
        role: "user",
        content: `Translate this image SEO metadata from ${localeNames[input.sourceLocale]} into the requested locales.

Return exactly this JSON shape:
{"translations":[{"locale":"en","alt":"","title":"","caption":"","description":""}]}

Rules:
- Return one item for each target locale: ${targetLocales.join(", ")}.
- Preserve product names, brand names, measurements, and factual meaning.
- Use natural local language and concise accessible ALT text; do not keyword-stuff.
- Do not add facts absent from the source.
- Keep empty optional source fields empty in every translation.
- Arabic must be natural Arabic text.

Glossary:
${settings.deepseek.glossary || "(none)"}

Source:
${JSON.stringify(input.source)}`
      }
    ],
    temperature: 0.2,
    maxTokens: 5000,
    timeoutMs: options.timeoutMs,
    trace: options.trace
  });

  let parsed: unknown;
  try {
    parsed = JSON.parse(extractJson(content));
  } catch {
    throw new ProductLocalizationError({
      code: "PROVIDER_INVALID_JSON",
      message: "AI 返回的图片 SEO 翻译格式不正确，请重新生成。",
      stage: "provider:parse"
    });
  }
  const translationsValue = parsed && typeof parsed === "object" && !Array.isArray(parsed)
    ? (parsed as Record<string, unknown>).translations
    : null;
  if (!Array.isArray(translationsValue)) {
    throw new ProductLocalizationError({
      code: "PROVIDER_INVALID_SCHEMA",
      message: "AI 返回结果缺少图片 SEO 翻译，请重新生成。",
      stage: "normalize"
    });
  }

  const translations = targetLocales.map((locale) => {
    const raw = translationsValue.find((item) => item && typeof item === "object" && !Array.isArray(item) && safeString((item as Record<string, unknown>).locale) === locale);
    if (!raw) {
      throw new ProductLocalizationError({
        code: "PROVIDER_INVALID_SCHEMA",
        message: `AI 返回结果缺少 ${localeLabels[locale]} 图片 SEO 翻译。`,
        stage: "normalize"
      });
    }
    return { locale, seo: normalizeMediaSeoEntry(raw) };
  });

  return { translations };
}

export type ProductLocalizationProviderOptions = {
  timeoutMs?: number;
  trace?: ProductLocalizationTrace;
};

export type DeepSeekProviderMessage = { role: "system" | "user"; content: string };
type ProviderPayload = {
  error?: { message?: string };
  choices?: Array<{ message?: { content?: string } }>;
};

function providerHttpMessage(status: number, providerMessage: string, model: string) {
  if (status === 401 || status === 403) return `DeepSeek 请求失败（HTTP ${status}），请检查 API Key。`;
  if (status === 429) return "DeepSeek 请求失败（HTTP 429），调用频率或账户余额可能受限。";
  if (status >= 500) return `DeepSeek 服务暂时不可用（HTTP ${status}）。`;
  if (providerMessage.toLowerCase().includes("model")) return `DeepSeek 当前模型 ${model} 不可用（HTTP ${status}），请检查模型设置。`;
  return `DeepSeek 请求失败（HTTP ${status}）。`;
}

function validateProviderSettings(settings: AiLocalizationSettings) {
  if (!settings.deepseek.enabled) {
    throw new ProductLocalizationError({
      code: "AI_DISABLED",
      message: "AI 本地化尚未启用，请先到 AI 设置中启用 DeepSeek。",
      stage: "settings"
    });
  }
  if (!settings.deepseek.apiKey) {
    throw new ProductLocalizationError({
      code: "API_KEY_MISSING",
      message: "DeepSeek API Key 尚未配置。",
      stage: "settings"
    });
  }

  try {
    const url = new URL(settings.deepseek.baseUrl);
    if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("invalid_protocol");
    return url;
  } catch {
    throw new ProductLocalizationError({
      code: "INVALID_SETTINGS",
      message: "DeepSeek Base URL 或模型设置无效，请重新保存 AI 设置。",
      stage: "settings"
    });
  }
}

export async function requestDeepSeekContent(
  settings: AiLocalizationSettings,
  {
    messages,
    temperature,
    maxTokens,
    timeoutMs = 60_000,
    trace
  }: {
    messages: DeepSeekProviderMessage[];
    temperature: number;
    maxTokens?: number;
    timeoutMs?: number;
    trace?: ProductLocalizationTrace;
  }
) {
  const baseUrl = validateProviderSettings(settings);
  const endpoint = `${baseUrl.toString().replace(/\/+$/, "")}/chat/completions`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  trace?.stage("provider:start", { model: settings.deepseek.model, host: baseUrl.hostname });

  try {
    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: "POST",
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${settings.deepseek.apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: settings.deepseek.model,
          response_format: { type: "json_object" },
          messages,
          temperature,
          ...(maxTokens ? { max_tokens: maxTokens } : {})
        })
      });
    } catch (error) {
      if (controller.signal.aborted || (error instanceof Error && error.name === "AbortError")) {
        throw new ProductLocalizationError({
          code: "PROVIDER_TIMEOUT",
          message: "DeepSeek 请求超时，请稍后重试。",
          stage: "provider"
        });
      }
      throw new ProductLocalizationError({
        code: "PROVIDER_NETWORK_ERROR",
        message: "无法连接 DeepSeek 服务，请检查网络、DNS 或 Base URL。",
        stage: "provider"
      });
    }

    trace?.stage("provider:response", {
      model: settings.deepseek.model,
      host: baseUrl.hostname,
      httpStatus: response.status
    });

    const responseText = await response.text();
    let payload: ProviderPayload | null = null;
    if (responseText) {
      try {
        payload = JSON.parse(responseText) as ProviderPayload;
      } catch {
        if (response.ok) {
          throw new ProductLocalizationError({
            code: "PROVIDER_INVALID_JSON",
            message: "DeepSeek 返回了无法解析的响应，请稍后重试。",
            stage: "provider:parse"
          });
        }
      }
    }

    if (!response.ok) {
      throw new ProductLocalizationError({
        code: "PROVIDER_HTTP_ERROR",
        message: providerHttpMessage(response.status, payload?.error?.message ?? "", settings.deepseek.model),
        stage: "provider",
        httpStatus: response.status
      });
    }

    const content = payload?.choices?.[0]?.message?.content;
    if (!content) {
      throw new ProductLocalizationError({
        code: "PROVIDER_EMPTY_RESPONSE",
        message: "DeepSeek 返回了空内容，请重新生成。",
        stage: "provider:parse"
      });
    }
    return content;
  } catch (error) {
    if (error instanceof ProductLocalizationError) throw error;
    if (controller.signal.aborted || (error instanceof Error && error.name === "AbortError")) {
      throw new ProductLocalizationError({
        code: "PROVIDER_TIMEOUT",
        message: "DeepSeek 请求超时，请稍后重试。",
        stage: "provider"
      });
    }
    throw new ProductLocalizationError({
      code: "PROVIDER_NETWORK_ERROR",
      message: "读取 DeepSeek 响应失败，请检查网络后重试。",
      stage: "provider"
    });
  } finally {
    clearTimeout(timeout);
  }
}

export async function testDeepSeekProductLocalizationConnection(
  settings: AiLocalizationSettings,
  options: ProductLocalizationProviderOptions = {}
) {
  const content = await requestDeepSeekContent(settings, {
    messages: [
      { role: "system", content: "Return strict JSON only." },
      { role: "user", content: "Return exactly this JSON object: {\"ok\":true}" }
    ],
    temperature: 0,
    maxTokens: 32,
    timeoutMs: options.timeoutMs,
    trace: options.trace
  });

  let parsed: unknown;
  try {
    parsed = JSON.parse(extractJson(content));
  } catch {
    throw new ProductLocalizationError({
      code: "PROVIDER_INVALID_JSON",
      message: "DeepSeek 连接成功，但 JSON 模式返回格式不正确。",
      stage: "provider:parse"
    });
  }
  options.trace?.stage("provider:parse:done");
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || (parsed as Record<string, unknown>).ok !== true) {
    throw new ProductLocalizationError({
      code: "PROVIDER_INVALID_SCHEMA",
      message: "DeepSeek 连接成功，但当前模型未按预期返回 JSON 对象。",
      stage: "normalize"
    });
  }
  options.trace?.stage("normalize:done");
}
