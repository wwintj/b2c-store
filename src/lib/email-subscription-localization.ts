import type { Locale } from "@/i18n/routing";
import { routing } from "@/i18n/routing";
import { ProductLocalizationError } from "@/lib/ai/product-localization-result";
import type {
  EmailSubscriptionSettings,
  SubscriptionFeedbackCopy,
  SubscriptionPlacementCopy
} from "@/lib/settings/email-subscription-settings";

export const emailSubscriptionCopyGroups = ["home", "footer", "blogPost", "messages"] as const;
export type EmailSubscriptionCopyGroup = (typeof emailSubscriptionCopyGroups)[number];
export type EmailSubscriptionApplyMode = "fill-empty" | "overwrite";

export const subscriptionPlacementFields = ["title", "description", "placeholder", "buttonText", "privacyText"] as const;
export const subscriptionMessageFields = ["successMessage", "duplicateMessage", "errorMessage", "invalidEmailMessage"] as const;
export type SubscriptionPlacementField = (typeof subscriptionPlacementFields)[number];
export type SubscriptionMessageField = (typeof subscriptionMessageFields)[number];
export type EmailSubscriptionCopyField = SubscriptionPlacementField | SubscriptionMessageField;

export type EmailSubscriptionLocalizationInput = {
  group: EmailSubscriptionCopyGroup;
  sourceLocale: Locale;
  targetLocales: Locale[];
  source: Record<string, string>;
};

export type EmailSubscriptionLocalizationDraft = {
  translations: Array<{ locale: Locale; values: Record<string, string> }>;
};

const placementLimits: Record<SubscriptionPlacementField, number> = {
  title: 120,
  description: 600,
  placeholder: 160,
  buttonText: 80,
  privacyText: 400
};
const messageLimit = 300;

export function emailSubscriptionFields(group: EmailSubscriptionCopyGroup): readonly EmailSubscriptionCopyField[] {
  return group === "messages" ? subscriptionMessageFields : subscriptionPlacementFields;
}

export function requiredEmailSubscriptionFields(group: EmailSubscriptionCopyGroup): readonly EmailSubscriptionCopyField[] {
  return group === "messages" ? subscriptionMessageFields : ["title", "placeholder", "buttonText"];
}

export function readEmailSubscriptionLocaleValues(
  settings: EmailSubscriptionSettings,
  group: EmailSubscriptionCopyGroup,
  locale: Locale
) {
  const copy = settings[group] as SubscriptionPlacementCopy | SubscriptionFeedbackCopy;
  const fields = copy as unknown as Record<string, Record<Locale, string>>;
  return Object.fromEntries(emailSubscriptionFields(group).map((field) => [field, fields[field][locale]]));
}

export function getEmailSubscriptionLocaleStatus(
  settings: EmailSubscriptionSettings,
  group: EmailSubscriptionCopyGroup,
  locale: Locale
) {
  const values = readEmailSubscriptionLocaleValues(settings, group, locale);
  const required = requiredEmailSubscriptionFields(group);
  const missing = required.filter((field) => !values[field]?.trim()).length;
  const filled = emailSubscriptionFields(group).filter((field) => values[field]?.trim()).length;
  return { missing, filled, complete: missing === 0, empty: filled === 0 };
}

export function hasFillableEmailSubscriptionFields(
  settings: EmailSubscriptionSettings,
  group: EmailSubscriptionCopyGroup,
  sourceLocale: Locale,
  targetLocales: Locale[]
) {
  const fields = emailSubscriptionFields(group);
  const sourceValues = readEmailSubscriptionLocaleValues(settings, group, sourceLocale);
  return targetLocales.some((locale) => {
    const values = readEmailSubscriptionLocaleValues(settings, group, locale);
    return fields.some((field) => sourceValues[field]?.trim() && !values[field]?.trim());
  });
}

function invalidSchema(message: string): never {
  throw new ProductLocalizationError({
    code: "PROVIDER_INVALID_SCHEMA",
    message,
    stage: "normalize"
  });
}

function limit(value: string, maximum: number) {
  return Array.from(value).slice(0, maximum).join("").trim();
}

export function normalizeEmailSubscriptionLocalizationDraft(
  raw: unknown,
  input: EmailSubscriptionLocalizationInput
): EmailSubscriptionLocalizationDraft {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    invalidSchema("AI 返回结果不是有效对象，请重新生成。");
  }
  const translations = (raw as Record<string, unknown>).translations;
  if (!Array.isArray(translations)) {
    invalidSchema("AI 返回格式不正确，请重新生成。");
  }

  const targets = Array.from(new Set(input.targetLocales));
  if (!targets.length || targets.some((locale) => locale === input.sourceLocale || !routing.locales.includes(locale))) {
    invalidSchema("AI 请求中的目标语言无效。");
  }
  if (translations.length !== targets.length) {
    invalidSchema("AI 返回结果缺少目标语言内容。");
  }

  const fields = emailSubscriptionFields(input.group);
  const requiredFields = new Set(requiredEmailSubscriptionFields(input.group));
  const expectedKeys = new Set(["locale", ...fields]);
  const byLocale = new Map<Locale, Record<string, string>>();

  for (const item of translations) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      invalidSchema("AI 返回的语言内容格式不正确。");
    }
    const record = item as Record<string, unknown>;
    const locale = typeof record.locale === "string" ? record.locale.trim() as Locale : null;
    if (!locale || locale === input.sourceLocale || !targets.includes(locale)) {
      invalidSchema("AI 返回了源语言或未请求的目标语言。");
    }
    if (byLocale.has(locale)) {
      invalidSchema("AI 返回了重复的目标语言。");
    }
    if (Object.keys(record).some((key) => !expectedKeys.has(key))) {
      invalidSchema("AI 返回了未预期的文案字段。");
    }

    const values: Record<string, string> = {};
    for (const field of fields) {
      if (typeof record[field] !== "string") {
        invalidSchema("AI 返回结果存在缺失或非文字字段。");
      }
      const maximum = input.group === "messages" ? messageLimit : placementLimits[field as SubscriptionPlacementField];
      const normalized = input.source[field]?.trim() ? limit(record[field] as string, maximum) : "";
      if (requiredFields.has(field) && !normalized) {
        invalidSchema("AI 返回结果存在空白的必填文案，请重新生成。");
      }
      values[field] = normalized;
    }
    byLocale.set(locale, values);
  }

  const missing = targets.find((locale) => !byLocale.has(locale));
  if (missing) invalidSchema("AI 返回结果缺少目标语言内容。");

  return { translations: targets.map((locale) => ({ locale, values: byLocale.get(locale)! })) };
}

function cloneSettings(settings: EmailSubscriptionSettings): EmailSubscriptionSettings {
  return JSON.parse(JSON.stringify(settings)) as EmailSubscriptionSettings;
}

export function applyEmailSubscriptionLocalizationDraft(
  settings: EmailSubscriptionSettings,
  group: EmailSubscriptionCopyGroup,
  sourceLocale: Locale,
  targetLocales: Locale[],
  draft: EmailSubscriptionLocalizationDraft,
  mode: EmailSubscriptionApplyMode
) {
  const next = cloneSettings(settings);
  const selected = new Set(targetLocales.filter((locale) => locale !== sourceLocale));
  const copy = next[group] as SubscriptionPlacementCopy | SubscriptionFeedbackCopy;
  const copyFields = copy as unknown as Record<string, Record<Locale, string>>;
  const appliedLocales: Locale[] = [];

  for (const translation of draft.translations) {
    if (!selected.has(translation.locale) || translation.locale === sourceLocale) continue;
    let changed = false;
    for (const field of emailSubscriptionFields(group)) {
      const localized = copyFields[field];
      const current = localized[translation.locale];
      const incoming = translation.values[field] ?? "";
      if (mode === "overwrite" || !current.trim()) {
        if (current !== incoming) changed = true;
        localized[translation.locale] = incoming;
      }
    }
    if (changed) appliedLocales.push(translation.locale);
  }

  return { settings: next, appliedLocales };
}
