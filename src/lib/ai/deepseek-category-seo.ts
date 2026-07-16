import type { Locale } from "@/i18n/routing";
import { routing } from "@/i18n/routing";
import {
  categorySeoDescriptionMaxLength,
  categorySeoFocusKeywordMaxLength,
  categorySeoTitleMaxLength,
  type CategorySeoEntry
} from "@/lib/category-seo";
import type { AiLocalizationSettings } from "@/lib/settings/ai-localization-settings";

export type CategorySeoDraftInput = {
  slug: string;
  locales: Array<{
    locale: Locale;
    name: string;
    description: string;
  }>;
};

export type CategorySeoDraft = {
  locales: Partial<Record<Locale, CategorySeoEntry>>;
  warnings: string[];
};

const localeNames: Record<Locale, string> = {
  zh: "Chinese",
  en: "English",
  es: "Spanish",
  fr: "French",
  ru: "Russian",
  ar: "Arabic"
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
  const match = trimmed.match(/\{[\s\S]*\}/);
  return match?.[0] || "";
}

function normalizeSeoDraft(raw: unknown): CategorySeoDraft {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("AI returned an invalid JSON object.");
  }

  const record = raw as Record<string, unknown>;
  const localesRecord = record.locales && typeof record.locales === "object" && !Array.isArray(record.locales)
    ? record.locales as Record<string, unknown>
    : {};
  const locales: Partial<Record<Locale, CategorySeoEntry>> = {};
  const warnings = Array.isArray(record.warnings)
    ? record.warnings.map(safeString).filter(Boolean)
    : [];

  for (const locale of routing.locales) {
    const value = localesRecord[locale];
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      warnings.push(`AI response is missing ${locale} SEO content.`);
      continue;
    }

    const entryRecord = value as Record<string, unknown>;
    const title = limitText(safeString(entryRecord.title), categorySeoTitleMaxLength);
    const focusKeyword = limitText(safeString(entryRecord.focusKeyword), categorySeoFocusKeywordMaxLength);
    const description = limitText(safeString(entryRecord.description), categorySeoDescriptionMaxLength);

    if (title || focusKeyword || description) {
      locales[locale] = {
        ...(title ? { title } : {}),
        ...(focusKeyword ? { focusKeyword } : {}),
        ...(description ? { description } : {})
      };
    } else {
      warnings.push(`AI response returned empty ${locale} SEO content.`);
    }
  }

  if (!Object.keys(locales).length) {
    throw new Error("AI response did not include usable SEO content.");
  }

  return {
    locales,
    warnings
  };
}

function buildPrompt(input: CategorySeoDraftInput, glossary: string) {
  return `You are an ecommerce SEO specialist for a single-merchant B2C/B2B storefront.

Generate multilingual category SEO draft fields for these locales:
${routing.locales.map((locale) => `- ${locale}: ${localeNames[locale]}`).join("\n")}

Return valid JSON only. Do not wrap the JSON in Markdown.

Required JSON schema:
{
  "locales": {
    "zh": { "title": "", "focusKeyword": "", "description": "" },
    "en": { "title": "", "focusKeyword": "", "description": "" },
    "es": { "title": "", "focusKeyword": "", "description": "" },
    "fr": { "title": "", "focusKeyword": "", "description": "" },
    "ru": { "title": "", "focusKeyword": "", "description": "" },
    "ar": { "title": "", "focusKeyword": "", "description": "" }
  },
  "warnings": []
}

Rules:
- SEO title should be natural, useful, and generally 50-70 characters where possible.
- Meta description should be natural, useful, and generally 120-160 characters where possible.
- Focus keyword should be one short natural phrase, not keyword stuffing.
- Do not generate Markdown or HTML.
- Do not invent certifications, prices, shipping promises, inventory, customer cases, or guarantees.
- Do not overpromise results.
- Keep the meaning aligned with the category name and description.
- Site context: B2C ecommerce / business website / foreign trade company website.

Glossary / terminology to preserve:
${glossary || "(none)"}

Category input:
${JSON.stringify(input, null, 2)}
`;
}

export async function generateDeepSeekCategorySeo(
  settings: AiLocalizationSettings,
  input: CategorySeoDraftInput
): Promise<CategorySeoDraft> {
  if (!settings.deepseek.enabled) {
    throw new Error("AI 本地化未启用，请先到 AI 设置中配置 DeepSeek。");
  }
  if (!settings.deepseek.apiKey) {
    throw new Error("DeepSeek API Key 未配置，请先到 AI 设置中配置 API Key。");
  }
  if (!input.locales.some((item) => item.name.trim())) {
    throw new Error("请先填写至少一个分类名称。");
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
            content: "You return strict JSON only for ecommerce category SEO drafts."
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

    return normalizeSeoDraft(parsed);
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("DeepSeek request timed out. Please try again later.");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
