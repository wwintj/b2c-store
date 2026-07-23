import { routing, type Locale } from "@/i18n/routing";
import {
  faqFieldLimits,
  type FaqCategoryLocaleValue,
  type FaqItemLocaleValue
} from "@/lib/faq-localization";
import {
  requestDeepSeekContent,
  type ProductLocalizationProviderOptions
} from "@/lib/ai/deepseek-product-localization";
import { ProductLocalizationError } from "@/lib/ai/product-localization-result";
import type { AiLocalizationSettings } from "@/lib/settings/ai-localization-settings";

const localeNames: Record<Locale, string> = {
  zh: "Simplified Chinese",
  en: "English",
  es: "Spanish",
  fr: "French",
  ru: "Russian",
  ar: "Arabic"
};

function clean(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function limit(value: string, max: number) {
  return Array.from(value).slice(0, max).join("").trim();
}

function rejectHtml(value: string, locale: Locale) {
  if (/<\/?[a-z][^>]*>/i.test(value)) {
    invalid(`AI 返回的 ${localeNames[locale]} 草稿包含 HTML，请重新生成。`);
  }
  return value;
}

function invalid(message: string): never {
  throw new ProductLocalizationError({
    code: "PROVIDER_INVALID_SCHEMA",
    message,
    stage: "normalize"
  });
}

function parseJson(content: string) {
  try {
    const trimmed = content.trim();
    const json = trimmed.startsWith("{") && trimmed.endsWith("}")
      ? trimmed
      : trimmed.match(/\{[\s\S]*\}/)?.[0];
    if (!json) throw new Error("missing_json");
    return JSON.parse(json) as unknown;
  } catch {
    throw new ProductLocalizationError({
      code: "PROVIDER_INVALID_JSON",
      message: "AI 返回内容不是有效 JSON，请重新生成。",
      stage: "provider:parse"
    });
  }
}

function objectRecord(value: unknown, message: string) {
  if (!value || typeof value !== "object" || Array.isArray(value)) invalid(message);
  return value as Record<string, unknown>;
}

function normalizeFaqLocale(value: unknown, locale: Locale): FaqItemLocaleValue {
  const record = objectRecord(value, `AI 返回结果缺少 ${localeNames[locale]} FAQ 草稿。`);
  if (typeof record.question !== "string" || typeof record.answer !== "string") {
    invalid(`AI 返回的 ${localeNames[locale]} FAQ 草稿字段无效。`);
  }
  const question = rejectHtml(limit(clean(record.question), faqFieldLimits.question), locale);
  const answer = rejectHtml(limit(clean(record.answer), faqFieldLimits.answer), locale);
  if (!question || !answer) invalid(`AI 返回的 ${localeNames[locale]} 问题和答案不能为空。`);
  return { question, answer };
}

function normalizeCategoryLocale(value: unknown, locale: Locale): FaqCategoryLocaleValue {
  const record = objectRecord(value, `AI 返回结果缺少 ${localeNames[locale]} FAQ 分类草稿。`);
  if (typeof record.name !== "string" || typeof record.description !== "string") {
    invalid(`AI 返回的 ${localeNames[locale]}分类草稿字段无效。`);
  }
  const name = rejectHtml(limit(clean(record.name), faqFieldLimits.categoryName), locale);
  const description = rejectHtml(limit(clean(record.description), faqFieldLimits.categoryDescription), locale);
  if (!name) invalid(`AI 返回的 ${localeNames[locale]}分类名称不能为空。`);
  return { name, description };
}

export type FaqAiDraft = {
  mode: FaqAiMode;
  locales: Partial<Record<Locale, FaqItemLocaleValue>>;
  changed?: boolean;
  changedFields?: Array<keyof FaqItemLocaleValue>;
  changeSummary?: string[];
};

export type FaqCategoryAiDraft = {
  mode: FaqAiMode;
  locales: Partial<Record<Locale, FaqCategoryLocaleValue>>;
  changed?: boolean;
  changedFields?: Array<keyof FaqCategoryLocaleValue>;
  changeSummary?: string[];
};

export type FaqAiMode = "all_locales" | "optimize_current";

export function normalizeFaqOptimizationText(value: string) {
  return value
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/g, ""))
    .join("\n")
    .trim();
}

function normalizeChangeSummary(value: unknown) {
  if (!Array.isArray(value)) invalid("AI 返回结果缺少 changeSummary 数组。");
  if (value.length > 5) invalid("AI 返回的优化摘要不能超过 5 条。");
  return value.map((item) => {
    if (typeof item !== "string") invalid("AI 返回的优化摘要格式无效。");
    const summary = item.trim();
    if (!summary || Array.from(summary).length > 120 || /<[^>]+>|[*_`#]/.test(summary)) {
      invalid("AI 返回的优化摘要无效或包含 HTML/Markdown。");
    }
    return summary;
  });
}

export function normalizeFaqAiDraft(
  raw: unknown,
  mode: FaqAiMode,
  targetLocale?: Locale,
  current?: FaqItemLocaleValue
): FaqAiDraft {
  const record = objectRecord(raw, "AI 返回结果不是有效对象。");
  if (mode === "optimize_current") {
    if (!targetLocale || !current) invalid("优化当前语言缺少原始内容。");
    if (clean(record.locale) !== targetLocale) invalid("AI 返回语言与目标语言不一致。");
    if (typeof record.changed !== "boolean") invalid("AI 返回结果缺少 changed 布尔值。");
    const optimized = normalizeFaqLocale(record, targetLocale);
    const changedFields = (["question", "answer"] as const).filter(
      (field) => normalizeFaqOptimizationText(current[field]) !== normalizeFaqOptimizationText(optimized[field])
    );
    return {
      mode,
      locales: { [targetLocale]: optimized },
      changed: changedFields.length > 0,
      changedFields,
      changeSummary: normalizeChangeSummary(record.changeSummary)
    };
  }
  const locales = objectRecord(record.locales, "AI 返回结果缺少多语言 FAQ 草稿。");
  return {
    mode,
    locales: Object.fromEntries(
      routing.locales.map((locale) => [locale, normalizeFaqLocale(locales[locale], locale)])
    ) as Record<Locale, FaqItemLocaleValue>
  };
}

export function normalizeFaqCategoryAiDraft(
  raw: unknown,
  mode: FaqAiMode,
  targetLocale?: Locale,
  current?: FaqCategoryLocaleValue
): FaqCategoryAiDraft {
  const record = objectRecord(raw, "AI 返回结果不是有效对象。");
  if (mode === "optimize_current") {
    if (!targetLocale || !current) invalid("优化当前语言缺少原始内容。");
    if (clean(record.locale) !== targetLocale) invalid("AI 返回语言与目标语言不一致。");
    if (typeof record.changed !== "boolean") invalid("AI 返回结果缺少 changed 布尔值。");
    const optimized = normalizeCategoryLocale(record, targetLocale);
    const changedFields = (["name", "description"] as const).filter(
      (field) => normalizeFaqOptimizationText(current[field]) !== normalizeFaqOptimizationText(optimized[field])
    );
    return {
      mode,
      locales: { [targetLocale]: optimized },
      changed: changedFields.length > 0,
      changedFields,
      changeSummary: normalizeChangeSummary(record.changeSummary)
    };
  }
  const locales = objectRecord(record.locales, "AI 返回结果缺少多语言分类草稿。");
  return {
    mode,
    locales: Object.fromEntries(
      routing.locales.map((locale) => [locale, normalizeCategoryLocale(locales[locale], locale)])
    ) as Record<Locale, FaqCategoryLocaleValue>
  };
}

function faqShape() {
  return `{"question":"","answer":""}`;
}

function categoryShape() {
  return `{"name":"","description":""}`;
}

export async function generateDeepSeekFaqDraft({
  settings,
  mode,
  sourceLocale,
  targetLocale,
  currentLocales,
  legacy,
  categoryNames,
  additionalInstructions,
  siteName,
  defaultLocale,
  enabledLocales,
  options
}: {
  settings: AiLocalizationSettings;
  mode: FaqAiMode;
  sourceLocale: Locale;
  targetLocale?: Locale;
  currentLocales: Record<Locale, FaqItemLocaleValue>;
  legacy: FaqItemLocaleValue;
  categoryNames: Partial<Record<Locale, string>>;
  additionalInstructions: string;
  siteName: string;
  defaultLocale: Locale;
  enabledLocales: Locale[];
  options?: ProductLocalizationProviderOptions;
}) {
  const source = currentLocales[sourceLocale];
  if (mode === "optimize_current" && (!source.question.trim() || !source.answer.trim())) {
    throw new ProductLocalizationError({
      code: "SERVER_ACTION_FAILED",
      message: "请先填写当前语言的问题和答案，再执行优化。",
      stage: "input"
    });
  }
  if (mode === "all_locales" && (!source.question.trim() || (!source.answer.trim() && !additionalInstructions.trim()))) {
    throw new ProductLocalizationError({
      code: "SERVER_ACTION_FAILED",
      message: "事实依据不足，请先填写源答案或补充要求。",
      stage: "input"
    });
  }
  if (mode === "optimize_current") {
    if (!targetLocale || sourceLocale !== targetLocale) {
      throw new ProductLocalizationError({
        code: "SERVER_ACTION_FAILED",
        message: "优化当前语言时，源语言和目标语言必须是当前编辑语言。",
        stage: "input"
      });
    }
    const content = await requestDeepSeekContent(settings, {
      messages: [
        {
          role: "system",
          content: "Return strict JSON only. Conservatively improve the supplied FAQ in the same language without changing any facts."
        },
        {
          role: "user",
          content: `Improve this ${localeNames[targetLocale]} FAQ for natural customer-service reading.

Return strict JSON only:
{"locale":"${targetLocale}","question":"","answer":"","changed":true,"changeSummary":[]}

Optimization goals:
- Correct grammar, spelling, punctuation, and awkward local phrasing.
- Remove repetition and redundancy; improve clarity and readability.
- Split overly long sentences and organize paragraphs when useful.
- Use a professional, friendly, direct customer-service tone.
- Keep the question and answer semantically consistent.
- Preserve brand names and glossary terminology.

Strict safeguards:
- Do not change facts, amounts, times, country or region coverage, fees, payment, shipping, refund, privacy, warranty, or legal policy.
- Do not add promises, links, HTML, Markdown, or facts absent from the original.
- Do not mechanically replace synonyms or add content merely to manufacture a difference.
- If the original is already clear, natural, and professional, return it unchanged with changed=false and an empty changeSummary.
- changeSummary must contain at most 5 concise items, each no more than 120 characters.

Context:
${JSON.stringify({
            siteName,
            locale: targetLocale,
            categoryName: categoryNames[targetLocale] || "",
            question: source.question,
            answer: source.answer,
            additionalInstructions
          }, null, 2)}

Glossary:
${settings.deepseek.glossary || "(none)"}`
        }
      ],
      temperature: 0.25,
      maxTokens: 1800,
      timeoutMs: options?.timeoutMs,
      trace: options?.trace
    });
    options?.trace?.stage("provider:parse:start");
    return normalizeFaqAiDraft(parseJson(content), mode, targetLocale, source);
  }

  const shape = `{"locales":{${routing.locales.map((locale) => `"${locale}":${faqShape()}`).join(",")}}}`;
  const prompt = `You localize factual FAQ content for a single-merchant international storefront.

Return strict JSON only in this shape:
${shape}

Rules:
- Preserve the exact meaning and facts from the source answer and administrator instructions.
- For payment, shipping, refunds, privacy, warranty, legal, pricing, timing, country coverage, fees, and guarantees, never invent facts.
- Do not add days, amounts, countries, fees, delivery times, refund promises, legal guarantees, links, HTML, Markdown, or explanations unless explicitly present in the source.
- Every requested locale must contain a natural question and a complete plain-text answer.
- Preserve brand names and glossary terminology.
- Do not modify category, status, sort order, SEO, links, images, or any other FAQ.
- Output JSON only.

Context:
${JSON.stringify({
    siteName,
    sourceLocale,
    targetLocale: targetLocale || null,
    defaultLocale,
    enabledLocales,
    categoryNames,
    source,
    legacy,
    currentLocales,
    additionalInstructions
  }, null, 2)}

Glossary:
${settings.deepseek.glossary || "(none)"}`;
  const content = await requestDeepSeekContent(settings, {
    messages: [
      { role: "system", content: "Return strict JSON only. Produce grounded, plain-text multilingual FAQ drafts without invented policy facts." },
      { role: "user", content: prompt }
    ],
    temperature: 0.25,
    maxTokens: mode === "all_locales" ? 9000 : 1800,
    timeoutMs: options?.timeoutMs,
    trace: options?.trace
  });
  options?.trace?.stage("provider:parse:start");
  return normalizeFaqAiDraft(parseJson(content), mode, targetLocale);
}

export async function generateDeepSeekFaqCategoryDraft({
  settings,
  mode,
  sourceLocale,
  targetLocale,
  currentLocales,
  legacy,
  additionalInstructions,
  siteName,
  options
}: {
  settings: AiLocalizationSettings;
  mode: FaqAiMode;
  sourceLocale: Locale;
  targetLocale?: Locale;
  currentLocales: Record<Locale, FaqCategoryLocaleValue>;
  legacy: FaqCategoryLocaleValue;
  additionalInstructions: string;
  siteName: string;
  options?: ProductLocalizationProviderOptions;
}) {
  const source = currentLocales[sourceLocale];
  if (mode === "optimize_current" && !source.name.trim()) {
    throw new ProductLocalizationError({
      code: "SERVER_ACTION_FAILED",
      message: "请先填写当前语言的分类名称，再执行优化。",
      stage: "input"
    });
  }
  if (mode === "all_locales" && !source.name.trim() && !legacy.name.trim()) {
    throw new ProductLocalizationError({
      code: "SERVER_ACTION_FAILED",
      message: "请先填写源语言分类名称，或导入旧分类内容。",
      stage: "input"
    });
  }
  if (mode === "optimize_current") {
    if (!targetLocale || sourceLocale !== targetLocale) {
      throw new ProductLocalizationError({
        code: "SERVER_ACTION_FAILED",
        message: "优化当前语言时，源语言和目标语言必须是当前编辑语言。",
        stage: "input"
      });
    }
    const content = await requestDeepSeekContent(settings, {
      messages: [
        {
          role: "system",
          content: "Return strict JSON only. Conservatively improve the supplied FAQ category in the same language."
        },
        {
          role: "user",
          content: `Improve this ${localeNames[targetLocale]} FAQ category without changing its meaning.

Return strict JSON only:
{"locale":"${targetLocale}","name":"","description":"","changed":true,"changeSummary":[]}

Correct grammar, spelling, punctuation, clarity, concision, and natural local phrasing. Use a professional, friendly, direct tone. Preserve brand names and glossary terminology.
Do not change facts, policy meaning, slug, status, sorting, links, or other languages. Do not add HTML or Markdown. Do not mechanically replace synonyms merely to create a difference.
If the original is already clear and natural, return it unchanged with changed=false and an empty changeSummary.
changeSummary must contain at most 5 concise items, each no more than 120 characters.

Context:
${JSON.stringify({
            siteName,
            locale: targetLocale,
            name: source.name,
            description: source.description,
            additionalInstructions
          }, null, 2)}

Glossary:
${settings.deepseek.glossary || "(none)"}`
        }
      ],
      temperature: 0.25,
      maxTokens: 700,
      timeoutMs: options?.timeoutMs,
      trace: options?.trace
    });
    options?.trace?.stage("provider:parse:start");
    return normalizeFaqCategoryAiDraft(parseJson(content), mode, targetLocale, source);
  }

  const shape = `{"locales":{${routing.locales.map((locale) => `"${locale}":${categoryShape()}`).join(",")}}}`;
  const content = await requestDeepSeekContent(settings, {
    messages: [
      { role: "system", content: "Return strict JSON only for concise FAQ category names and descriptions." },
      {
        role: "user",
        content: `Create natural localized FAQ category copy for ${siteName}.
Required shape:
${shape}
Do not output HTML, Markdown, links, slugs, status, sort order, explanations, or invented policy facts.
Preserve meaning and glossary terminology.
Context:
${JSON.stringify({ sourceLocale, targetLocale: targetLocale || null, currentLocales, legacy, additionalInstructions }, null, 2)}
Glossary:
${settings.deepseek.glossary || "(none)"}`
      }
    ],
    temperature: 0.3,
    maxTokens: mode === "all_locales" ? 3500 : 700,
    timeoutMs: options?.timeoutMs,
    trace: options?.trace
  });
  options?.trace?.stage("provider:parse:start");
  return normalizeFaqCategoryAiDraft(parseJson(content), mode, targetLocale);
}
