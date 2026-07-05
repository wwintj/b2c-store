import type { Locale } from "@/i18n/routing";
import { normalizeBlogSlug } from "@/lib/blog";
import type { AiLocalizationSettings } from "@/lib/settings/ai-localization-settings";

export type BlogLocalizationInput = {
  sourceLocale: Locale;
  targetLocale: Locale;
  source: {
    title: string;
    slug: string;
    excerpt: string;
    content: string;
    seoTitle: string;
    focusKeyword: string;
    metaDescription: string;
    ogTitle: string;
    ogDescription: string;
    tags: string[];
  };
  generateSeoFields: boolean;
  generateLocalizedSlug: boolean;
};

export type BlogLocalizationDraft = {
  locale: Locale;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  seoTitle: string;
  focusKeyword: string;
  metaDescription: string;
  ogTitle: string;
  ogDescription: string;
  tags: string[];
};

export type MarkdownQualityWarning = {
  code: string;
  message: string;
};

export type BlogLocalizationResult = BlogLocalizationDraft & {
  warnings: MarkdownQualityWarning[];
};

const localeNames: Record<Locale, string> = {
  zh: "Chinese",
  en: "English",
  es: "Spanish",
  fr: "French",
  ru: "Russian",
  ar: "Arabic"
};

function countMatches(value: string, pattern: RegExp) {
  return value.match(pattern)?.length ?? 0;
}

function markdownQualityWarnings(source: string, target: string): MarkdownQualityWarning[] {
  const checks = [
    {
      code: "fenced_code_blocks",
      label: "fenced code blocks",
      source: countMatches(source, /```/g),
      target: countMatches(target, /```/g)
    },
    {
      code: "inline_code",
      label: "inline code spans",
      source: countMatches(source, /`[^`\n]+`/g),
      target: countMatches(target, /`[^`\n]+`/g)
    },
    {
      code: "markdown_links",
      label: "markdown links",
      source: countMatches(source, /(?<!!)\[[^\]]+\]\([^)]+\)/g),
      target: countMatches(target, /(?<!!)\[[^\]]+\]\([^)]+\)/g)
    },
    {
      code: "markdown_images",
      label: "markdown images",
      source: countMatches(source, /!\[[^\]]*]\([^)]+\)/g),
      target: countMatches(target, /!\[[^\]]*]\([^)]+\)/g)
    }
  ];

  const warnings = checks.flatMap((check) => {
    if (check.source === check.target) return [];
    return [{
      code: check.code,
      message: `AI output changed the number of ${check.label} (${check.source} → ${check.target}). Please review carefully before applying.`
    }];
  });

  if (countMatches(target, /```/g) % 2 !== 0) {
    warnings.push({
      code: "unbalanced_fences",
      message: "AI output has an odd number of fenced code markers. Please review code blocks before applying."
    });
  }

  return warnings;
}

function focusKeywordWarnings(value: string, usedFallback: boolean): MarkdownQualityWarning[] {
  const text = value.trim();
  const warnings: MarkdownQualityWarning[] = [];

  if (usedFallback || !text) {
    warnings.push({
      code: "missing_focus_keyword",
      message: "AI output did not include a focus keyword. A fallback was used; please review it before applying."
    });
    return warnings;
  }

  if (Array.from(text).length > 80) {
    warnings.push({
      code: "long_focus_keyword",
      message: "AI output focus keyword looks long. Please keep it concise and natural."
    });
  }

  if ((text.match(/[,，、;]/g)?.length ?? 0) >= 3) {
    warnings.push({
      code: "keyword_stuffing_focus_keyword",
      message: "AI output focus keyword may look like keyword stuffing. Please review before applying."
    });
  }

  return warnings;
}

function safeString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function safeTags(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => safeString(item)).filter(Boolean).slice(0, 12);
}

function extractJson(text: string) {
  const trimmed = text.trim();
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) return trimmed;
  const match = trimmed.match(/\{[\s\S]*\}/);
  return match?.[0] || "";
}

function normalizeDraft(raw: unknown, input: BlogLocalizationInput) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("AI returned an invalid JSON object.");
  }

  const record = raw as Record<string, unknown>;
  const locale = safeString(record.locale);
  const title = safeString(record.title);
  const content = safeString(record.content);
  const tags = safeTags(record.tags);
  const rawFocusKeyword = safeString(record.focusKeyword);
  const focusKeyword = rawFocusKeyword || tags[0] || title.split(/\s+/).slice(0, 4).join(" ");
  const slug = normalizeBlogSlug(safeString(record.slug)) || normalizeBlogSlug(title);

  if (locale !== input.targetLocale) {
    throw new Error("AI returned a different target locale.");
  }

  if (!title || !content) {
    throw new Error("AI response is missing required title or content.");
  }

  if (!slug) {
    throw new Error("AI response did not include a valid slug.");
  }

  return {
    draft: {
      locale: input.targetLocale,
      title,
      slug,
      excerpt: safeString(record.excerpt),
      content,
      seoTitle: safeString(record.seoTitle),
      focusKeyword,
      metaDescription: safeString(record.metaDescription),
      ogTitle: safeString(record.ogTitle),
      ogDescription: safeString(record.ogDescription),
      tags
    },
    focusKeywordFallback: !rawFocusKeyword
  };
}

function buildPrompt(input: BlogLocalizationInput, glossary: string) {
  const target = localeNames[input.targetLocale];
  const source = localeNames[input.sourceLocale];

  return `You are an expert ecommerce and B2B/B2C content localizer.

Localize this Blog article from ${source} (${input.sourceLocale}) to ${target} (${input.targetLocale}).
This is AI localization, not literal translation. Make it natural for native readers while preserving factual meaning.

Return valid JSON only. Do not wrap the JSON in Markdown.

Required JSON schema:
{
  "locale": "${input.targetLocale}",
  "title": "",
  "slug": "",
  "excerpt": "",
  "content": "",
  "seoTitle": "",
  "focusKeyword": "",
  "metaDescription": "",
  "ogTitle": "",
  "ogDescription": "",
  "tags": []
}

Rules:
- locale must be exactly "${input.targetLocale}".
- Preserve Markdown structure and heading hierarchy.
- Do not add a new H1 inside content.
- Do not translate fenced code blocks.
- Do not translate inline code.
- Do not modify shell commands, file paths, URLs, environment variable names, package names, product model numbers, or brand names unless glossary says so.
- Keep images markdown syntax unchanged.
- Keep links markdown syntax valid.
- Localize title, excerpt, SEO title, meta description, OG fields, and tags naturally.
- Avoid keyword stuffing.
- seoTitle should be concise and search-friendly.
- Generate one localized primary focus keyword for SEO.
- The focus keyword should be highly relevant to the article topic.
- Keep the focus keyword natural for native readers and aligned with the title, SEO title, meta description, slug, and opening paragraph.
- Do not mechanically copy the full title as the focus keyword.
- English focus keyword: 2-6 words when possible.
- Chinese focus keyword: concise phrase, usually 2-10 Chinese characters when possible.
- Spanish, French, Russian, and Arabic focus keyword: natural local search phrase.
- metaDescription should be concise and natural.
- tags should contain 5-8 localized items when possible.
- slug must be lowercase, hyphen-separated, ASCII when possible, with no slash, question mark, hash, or ampersand.
- Generate SEO fields: ${input.generateSeoFields ? "yes" : "no, use concise safe fallbacks"}.
- Generate localized slug: ${input.generateLocalizedSlug ? "yes" : "no, keep a safe slug based on source"}.

Glossary / terminology to preserve:
${glossary || "(none)"}

Source article:
${JSON.stringify(input.source, null, 2)}
`;
}

export async function generateDeepSeekBlogLocalization(
  settings: AiLocalizationSettings,
  input: BlogLocalizationInput
): Promise<BlogLocalizationResult> {
  if (!settings.deepseek.enabled) {
    throw new Error("DeepSeek AI localization is disabled.");
  }
  if (!settings.deepseek.apiKey) {
    throw new Error("DeepSeek API Key is not configured.");
  }
  if (input.source.content.length > 20_000) {
    throw new Error("This article is too long for one localization request. Please shorten the content or split the article.");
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
            content: "You return strict JSON only and preserve Markdown technical content exactly where instructed."
          },
          {
            role: "user",
            content: buildPrompt(input, settings.deepseek.glossary)
          }
        ],
        temperature: 0.4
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

    const normalized = normalizeDraft(parsed, input);
    const draft = normalized.draft;
    return {
      ...draft,
      warnings: [
        ...markdownQualityWarnings(input.source.content, draft.content),
        ...focusKeywordWarnings(draft.focusKeyword, normalized.focusKeywordFallback)
      ]
    };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("DeepSeek request timed out. Please try again later.");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
