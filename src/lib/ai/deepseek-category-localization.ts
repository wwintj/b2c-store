import type { Locale } from "@/i18n/routing";
import { routing } from "@/i18n/routing";
import type { AiLocalizationSettings } from "@/lib/settings/ai-localization-settings";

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
  description: string;
};

export type CategoryLocalizationDraft = {
  slug: string;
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
const maxSlugLength = 120;

function safeString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function limitText(value: string, maxLength: number) {
  return Array.from(value).slice(0, maxLength).join("").trim();
}

function normalizeCategorySlug(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, maxSlugLength)
    .replace(/-+$/g, "");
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
    const description = limitText(safeString(record.description), maxDescriptionLength);
    if (!name) continue;

    byLocale.set(locale as Locale, {
      locale: locale as Locale,
      name,
      description
    });
  }

  const missingLocale = routing.locales.find((locale) => !byLocale.has(locale));
  if (missingLocale) {
    throw new Error(`AI response is missing ${missingLocale} category content.`);
  }

  return routing.locales.map((locale) => byLocale.get(locale)!);
}

function normalizeDraft(raw: unknown, input: CategoryLocalizationInput): CategoryLocalizationDraft {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("AI returned an invalid JSON object.");
  }

  const record = raw as Record<string, unknown>;
  const translations = normalizeTranslations(record.translations);
  const englishName = translations.find((item) => item.locale === "en")?.name || input.source.name;
  const slug = input.generateSlug
    ? normalizeCategorySlug(safeString(record.slug)) || normalizeCategorySlug(englishName)
    : normalizeCategorySlug(englishName);

  if (!slug) {
    throw new Error("AI response did not include a valid slug.");
  }

  return {
    slug,
    translations
  };
}

function buildPrompt(input: CategoryLocalizationInput, glossary: string) {
  const source = localeNames[input.sourceLocale];

  return `You are an expert ecommerce category localizer for a single-merchant B2C/B2B storefront.

Create multilingual category copy from ${source} (${input.sourceLocale}) for these locales:
${routing.locales.map((locale) => `- ${locale}: ${localeNames[locale]}`).join("\n")}

Return valid JSON only. Do not wrap the JSON in Markdown.

Required JSON schema:
{
  "slug": "",
  "translations": [
    { "locale": "en", "name": "", "description": "" },
    { "locale": "zh", "name": "", "description": "" },
    { "locale": "es", "name": "", "description": "" },
    { "locale": "fr", "name": "", "description": "" },
    { "locale": "ru", "name": "", "description": "" },
    { "locale": "ar", "name": "", "description": "" }
  ]
}

Rules:
- Include every required locale exactly once.
- English is the default storefront category name.
- Keep category names concise and natural for ecommerce navigation.
- Descriptions should be short, useful category summaries, not keyword stuffing.
- Preserve product category meaning across all locales.
- Do not invent brand claims, certifications, prices, shipping promises, or product specs.
- slug must be lowercase, hyphen-separated, ASCII when possible, with no slash, question mark, hash, or ampersand.
- Generate global slug: ${input.generateSlug ? "yes" : "yes, use a safe English category slug"}.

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

    return normalizeDraft(parsed, input);
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("DeepSeek request timed out. Please try again later.");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
