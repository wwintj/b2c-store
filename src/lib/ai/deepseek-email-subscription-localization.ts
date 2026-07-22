import type { Locale } from "@/i18n/routing";
import { requestDeepSeekContent, type ProductLocalizationProviderOptions } from "@/lib/ai/deepseek-product-localization";
import { ProductLocalizationError } from "@/lib/ai/product-localization-result";
import {
  emailSubscriptionFields,
  normalizeEmailSubscriptionLocalizationDraft,
  type EmailSubscriptionLocalizationDraft,
  type EmailSubscriptionLocalizationInput
} from "@/lib/email-subscription-localization";
import type { AiLocalizationSettings } from "@/lib/settings/ai-localization-settings";

const localeNames: Record<Locale, string> = {
  zh: "Chinese",
  en: "English",
  es: "Spanish",
  fr: "French",
  ru: "Russian",
  ar: "Arabic"
};

function extractJson(text: string) {
  const trimmed = text.trim();
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) return trimmed;
  return trimmed.match(/\{[\s\S]*\}/)?.[0] || "";
}

function buildPrompt(input: EmailSubscriptionLocalizationInput, glossary: string) {
  const fields = emailSubscriptionFields(input.group);
  const shape = Object.fromEntries(fields.map((field) => [field, ""]));
  const groupRules = input.group === "messages"
    ? `- Preserve each message state exactly: success remains success, duplicate clearly means already subscribed, invalidEmail clearly means an invalid email, and error remains a friendly generic failure.
- Never claim a confirmation email was sent and never include technical error codes.`
    : `- Localize naturally for ecommerce and content websites; do not translate mechanically.
- Keep titles and button labels concise, placeholders suitable for email input, and privacy copy neutral and trustworthy.
- Do not invent discounts, gifts, sending frequency, legal promises, or features absent from the source.`;

  return `Localize one email subscription copy group from ${localeNames[input.sourceLocale]} (${input.sourceLocale}) into exactly these target locales: ${input.targetLocales.map((locale) => `${locale} (${localeNames[locale]})`).join(", ")}.

Return valid JSON only, with this exact shape:
{"translations":[${input.targetLocales.map((locale) => JSON.stringify({ locale, ...shape })).join(",")}]}

Rules:
- Return every requested target locale exactly once; never return the source locale or another locale.
- Every listed field must be a string.
- Source fields that are empty must remain empty in every target.
- Preserve brand names and follow the glossary.
- Use natural local language. Arabic must be natural Arabic.
- Do not use HTML or Markdown.
${groupRules}

Glossary:
${glossary || "(none)"}

Source group (${input.group}):
${JSON.stringify(input.source, null, 2)}`;
}

export async function generateDeepSeekEmailSubscriptionLocalization(
  settings: AiLocalizationSettings,
  input: EmailSubscriptionLocalizationInput,
  options: ProductLocalizationProviderOptions = {}
): Promise<EmailSubscriptionLocalizationDraft> {
  const content = await requestDeepSeekContent(settings, {
    messages: [
      { role: "system", content: "Return strict JSON only for email subscription interface copy localization." },
      { role: "user", content: buildPrompt(input, settings.deepseek.glossary) }
    ],
    temperature: 0.2,
    maxTokens: 5000,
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
      message: "AI 返回格式不正确，请重新生成。",
      stage: "provider:parse"
    });
  }
  options.trace?.stage("provider:parse:done");
  const draft = normalizeEmailSubscriptionLocalizationDraft(parsed, input);
  options.trace?.stage("normalize:done");
  return draft;
}
