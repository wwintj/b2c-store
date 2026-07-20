import type { Locale } from "@/i18n/routing";
import { routing } from "@/i18n/routing";
import type { AiLocalizationSettings } from "@/lib/settings/ai-localization-settings";
import { normalizeCategoryLocalizedSlug } from "@/lib/category-localized-slug";

export type CategoryLocalizationInput = {
  sourceLocale: Locale;
  source: {
    name: string;
    description: string;
  };
  generateSlug: boolean;
};

export type CategoryLocaleDraft = {
  locale: Locale;
  name: string;
  slug: string;
  description: string;
};

export type CategoryLocalizationDraft = {
  translations: CategoryLocaleDraft[];
};

const localeNames: Record<Locale, string> = {
  zh: "Chinese",
  en: "English",
  es: "Spanish",
  fr: "French",
  ru: "Russian",
  ar: "Arabic"
};

const maxNameLength = 160;
const maxDescriptionLength = 1_000;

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

function normalizeTranslations(value: unknown) {
  if (!Array.isArray(value)) {
    throw new Error("AI response is missing translations.");
  }

  const byLocale = new Map<Locale, CategoryLocaleDraft>();

  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const record = item as Record<string, unknown>;
    const locale = safeString(record.locale);
    if (!routing.locales.includes(locale as Locale)) continue;

    const name = limitText(safeString(record.name), maxNameLength);
    const slug = normalizeCategoryLocalizedSlug(safeString(record.slug)) || normalizeCategoryLocalizedSlug(name);
    const description = limitText(safeString(record.description), maxDescriptionLength);
    if (!name) continue;
    if (!slug) {
      throw new Error(`AI response is missing a valid ${locale} category slug.`);
    }

    byLocale.set(locale as Locale, {
      locale: locale as Locale,
      name,
      slug,
      description
    });
  }

  const missingLocale = routing.locales.find((locale) => !byLocale.has(locale));
  if (missingLocale) {
    throw new Error(`AI response is missing ${missingLocale} category content.`);
  }

  return routing.locales.map((locale) => byLocale.get(locale)!);
}

function normalizeDraft(raw: unknown): CategoryLocalizationDraft {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("AI returned an invalid JSON object.");
  }

  const translations = normalizeTranslations((raw as Record<string, unknown>).translations);
  return { translations };
}

function buildPrompt(input: CategoryLocalizationInput, glossary: string) {
  const source = localeNames[input.sourceLocale];

  return `You are an expert ecommerce category localizer for a single-merchant B2C/B2B storefront.

Create multilingual category copy from ${source} (${input.sourceLocale}) for these locales:
${routing.locales.map((locale) => `- ${locale}: ${localeNames[locale]}`).join("\n")}

Return valid JSON only. Do not wrap the JSON in Markdown.

Required JSON schema:
{
  "translations": [
    { "locale": "en", "name": "", "slug": "", "description": "" },
    { "locale": "zh", "name": "", "slug": "", "description": "" },
    { "locale": "es", "name": "", "slug": "", "description": "" },
    { "locale": "fr", "name": "", "slug": "", "description": "" },
    { "locale": "ru", "name": "", "slug": "", "description": "" },
    { "locale": "ar", "name": "", "slug": "", "description": "" }
  ]
}

Rules:
- Include every required locale exactly once.
- English is the default storefront category name.
- Keep category names concise and natural for ecommerce navigation.
- Descriptions should be short, useful category summaries, not keyword stuffing.
- Preserve product category meaning across all locales.
- Do not invent brand claims, certifications, prices, shipping promises, or product specs.
- Every locale must include its own slug based on that locale's category name and search usage.
- Every slug must contain ASCII lowercase letters, numbers, and single hyphens only.
- Transliterate Chinese, Russian, and Arabic naturally and consistently into Latin characters.
- Never use Unicode, slashes, question marks, hashes, ampersands, random numbers, or meaningless affixes in slugs.
- Generate localized slugs: ${input.generateSlug ? "yes" : "yes; they are required for a valid draft"}.

Glossary / terminology to preserve:
${glossary || "(none)"}

Source category:
${JSON.stringify(input.source, null, 2)}
`;
}

export async function generateDeepSeekCategoryLocalization(
  settings: AiLocalizationSettings,
  input: CategoryLocalizationInput
): Promise<CategoryLocalizationDraft> {
  if (!settings.deepseek.enabled) {
    throw new Error("AI 本地化未启用，请先到 AI 设置中配置 DeepSeek。");
  }
  if (!settings.deepseek.apiKey) {
    throw new Error("DeepSeek API Key 未配置，请先到 AI 设置中配置 API Key。");
  }
  if (!input.source.name.trim()) {
    throw new Error("请先填写源分类名称。");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45_000);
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
            content: "You return strict JSON only for ecommerce category localization."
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

    return normalizeDraft(parsed);
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("DeepSeek request timed out. Please try again later.");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
