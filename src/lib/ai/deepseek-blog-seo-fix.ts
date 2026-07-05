import "server-only";

import type { Locale } from "@/i18n/routing";
import { normalizeBlogSlug } from "@/lib/blog";
import type { AiLocalizationSettings } from "@/lib/settings/ai-localization-settings";

export type BlogAiSeoFixIssue = {
  key: string;
  severity: string;
  message: string;
  suggestion?: string;
};

export type BlogAiSeoFixInput = {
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
  qualityScore: number;
  qualityStatus: string;
  qualityIssues: BlogAiSeoFixIssue[];
};

export type BlogAiSeoFixFieldUpdates = {
  title?: string;
  slug?: string;
  excerpt?: string;
  seoTitle?: string;
  focusKeyword?: string;
  metaDescription?: string;
  ogTitle?: string;
  ogDescription?: string;
  tags?: string[];
};

export type BlogAiSeoFixImageAltSuggestion = {
  imageUrl: string;
  currentAlt: string;
  suggestedAlt: string;
  reason: string;
};

export type BlogAiSeoFixContentSuggestion = {
  type: string;
  reason: string;
  suggestedText?: string;
  suggestedHeadings?: string[];
};

export type BlogAiSeoFixInternalLinkSuggestion = {
  anchorText: string;
  suggestedUrl: string;
  reason: string;
};

export type BlogAiSeoFixResult = {
  locale: Locale;
  summary: string;
  fieldUpdates: BlogAiSeoFixFieldUpdates;
  imageAltSuggestions: BlogAiSeoFixImageAltSuggestion[];
  contentSuggestions: BlogAiSeoFixContentSuggestion[];
  internalLinkSuggestions: BlogAiSeoFixInternalLinkSuggestion[];
  warnings: string[];
  notes: string[];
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

function safeStringArray(value: unknown, limit = 12) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => safeString(item)).filter(Boolean).slice(0, limit);
}

function safeObject(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function extractJson(text: string) {
  const trimmed = text.trim();
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) return trimmed;
  const match = trimmed.match(/\{[\s\S]*\}/);
  return match?.[0] || "";
}

function parseMarkdownImages(content: string) {
  return Array.from(content.matchAll(/!\[([^\]]*)\]\(([^)\s]+)[^)]*\)/g)).map((match) => ({
    alt: match[1]?.trim() ?? "",
    url: match[2]?.trim() ?? ""
  }));
}

function normalizeFieldUpdates(value: unknown) {
  const record = safeObject(value);
  const updates: BlogAiSeoFixFieldUpdates = {};
  const title = safeString(record.title);
  const slug = normalizeBlogSlug(safeString(record.slug));
  const excerpt = safeString(record.excerpt);
  const seoTitle = safeString(record.seoTitle);
  const focusKeyword = safeString(record.focusKeyword);
  const metaDescription = safeString(record.metaDescription);
  const ogTitle = safeString(record.ogTitle);
  const ogDescription = safeString(record.ogDescription);
  const tags = safeStringArray(record.tags, 12);

  if (title) updates.title = title;
  if (slug) updates.slug = slug;
  if (excerpt) updates.excerpt = excerpt;
  if (seoTitle) updates.seoTitle = seoTitle;
  if (focusKeyword) updates.focusKeyword = focusKeyword;
  if (metaDescription) updates.metaDescription = metaDescription;
  if (ogTitle) updates.ogTitle = ogTitle;
  if (ogDescription) updates.ogDescription = ogDescription;
  if (tags.length) updates.tags = tags;

  return updates;
}

function normalizeImageAltSuggestions(value: unknown, input: BlogAiSeoFixInput) {
  if (!Array.isArray(value)) return [];
  const images = parseMarkdownImages(input.content);
  const imageUrls = new Set(images.map((image) => image.url));
  const currentAltByUrl = new Map(images.map((image) => [image.url, image.alt]));

  return value.flatMap((item): BlogAiSeoFixImageAltSuggestion[] => {
    const record = safeObject(item);
    const imageUrl = safeString(record.imageUrl);
    const suggestedAlt = safeString(record.suggestedAlt);
    if (!imageUrl || !suggestedAlt || !imageUrls.has(imageUrl)) return [];
    return [{
      imageUrl,
      currentAlt: safeString(record.currentAlt) || currentAltByUrl.get(imageUrl) || "",
      suggestedAlt,
      reason: safeString(record.reason)
    }];
  }).slice(0, 20);
}

function normalizeContentSuggestions(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): BlogAiSeoFixContentSuggestion[] => {
    const record = safeObject(item);
    const type = safeString(record.type);
    const reason = safeString(record.reason);
    if (!type && !reason) return [];
    return [{
      type: type || "content",
      reason,
      suggestedText: safeString(record.suggestedText),
      suggestedHeadings: safeStringArray(record.suggestedHeadings, 12)
    }];
  }).slice(0, 12);
}

function normalizeInternalLinkSuggestions(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): BlogAiSeoFixInternalLinkSuggestion[] => {
    const record = safeObject(item);
    const anchorText = safeString(record.anchorText);
    const reason = safeString(record.reason);
    if (!anchorText && !reason) return [];
    return [{
      anchorText,
      suggestedUrl: safeString(record.suggestedUrl),
      reason
    }];
  }).slice(0, 12);
}

function normalizeResult(raw: unknown, input: BlogAiSeoFixInput): BlogAiSeoFixResult {
  const record = safeObject(raw);
  const locale = safeString(record.locale);

  if (locale !== input.locale) {
    throw new Error("DeepSeek returned fixes for a different locale.");
  }

  return {
    locale: input.locale,
    summary: safeString(record.summary) || "AI generated SEO improvement suggestions for the current language.",
    fieldUpdates: normalizeFieldUpdates(record.fieldUpdates),
    imageAltSuggestions: normalizeImageAltSuggestions(record.imageAltSuggestions, input),
    contentSuggestions: normalizeContentSuggestions(record.contentSuggestions),
    internalLinkSuggestions: normalizeInternalLinkSuggestions(record.internalLinkSuggestions),
    warnings: safeStringArray(record.warnings, 20),
    notes: safeStringArray(record.notes, 20)
  };
}

function buildPrompt(input: BlogAiSeoFixInput, glossary: string) {
  return `You are an SEO editor for a multilingual B2B/B2C website.
Use the provided SEO Quality issues as the source of truth.
Generate practical fixes for the current language version only.
Return valid JSON only. Do not wrap JSON in Markdown.
Do not rewrite the full article.
Do not remove Markdown structure.
Do not modify fenced code blocks.
Do not modify inline code.
Do not modify URLs, file paths, commands, environment variables, package names, product model numbers, or brand names unless explicitly instructed by glossary.
Avoid keyword stuffing.
Use natural language for native readers.
Do not invent internal URLs. If no verified internal URL candidates are provided, only suggest anchor topics, not actual URLs.

Current language: ${localeNames[input.locale]} (${input.locale})
Quality score: ${input.qualityScore}/100
Quality status: ${input.qualityStatus}

Required JSON schema:
{
  "locale": "${input.locale}",
  "summary": "",
  "fieldUpdates": {
    "title": "",
    "slug": "",
    "excerpt": "",
    "seoTitle": "",
    "focusKeyword": "",
    "metaDescription": "",
    "ogTitle": "",
    "ogDescription": "",
    "tags": []
  },
  "imageAltSuggestions": [
    { "imageUrl": "", "currentAlt": "", "suggestedAlt": "", "reason": "" }
  ],
  "contentSuggestions": [
    { "type": "", "reason": "", "suggestedText": "", "suggestedHeadings": [] }
  ],
  "internalLinkSuggestions": [
    { "anchorText": "", "suggestedUrl": "", "reason": "" }
  ],
  "warnings": [],
  "notes": []
}

Rules:
- locale must be exactly "${input.locale}".
- fieldUpdates can include only fields that need improvement.
- If focusKeyword is missing, generate one localized primary focus keyword.
- If seoTitle is missing or weak, generate a concise SEO title.
- If metaDescription is missing or weak, generate a natural meta description.
- If excerpt is missing, generate a concise excerpt.
- If tags are missing, generate 5-8 relevant tags.
- If ogTitle or ogDescription are missing, generate suitable social sharing fields.
- If slug is missing or invalid, suggest a safe lowercase hyphen-separated ASCII slug.
- If image alt is missing, suggest alt text based on article context and image filename.
- imageAltSuggestions must only reference Markdown image URLs that exist in content.
- For content issues, provide suggestions only; do not output a rewritten full article.
- For internal links, provide suggestions only and do not invent URLs.

Glossary / terminology to preserve:
${glossary || "(none)"}

Current article and SEO data:
${JSON.stringify({
    locale: input.locale,
    title: input.title,
    slug: input.slug,
    excerpt: input.excerpt,
    content: input.content,
    seoTitle: input.seoTitle,
    focusKeyword: input.focusKeyword,
    metaDescription: input.metaDescription,
    ogTitle: input.ogTitle,
    ogDescription: input.ogDescription,
    tags: input.tags,
    qualityIssues: input.qualityIssues
  }, null, 2)}
`;
}

export async function generateDeepSeekBlogSeoFix(
  settings: AiLocalizationSettings,
  input: BlogAiSeoFixInput
): Promise<BlogAiSeoFixResult> {
  if (!settings.deepseek.enabled) {
    throw new Error("DeepSeek 尚未启用。请先到 AI Localization 设置中启用 DeepSeek。");
  }
  if (!settings.deepseek.apiKey) {
    throw new Error("DeepSeek API Key 尚未配置。请先到 AI Localization 设置中填写 API Key。");
  }
  if (!input.title.trim() && !input.content.trim()) {
    throw new Error("当前语言标题和正文为空，无法生成 AI SEO 修复建议。");
  }
  if (input.content.length > 20_000) {
    throw new Error("This article is too long for one AI SEO fix request. Please shorten the content or fix the SEO fields manually.");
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
            content: "You return strict JSON only. You suggest SEO fixes without rewriting the full article."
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

    return normalizeResult(parsed, input);
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("DeepSeek request timed out. Please try again later.");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
