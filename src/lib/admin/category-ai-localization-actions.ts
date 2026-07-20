"use server";

import { routing, type Locale } from "@/i18n/routing";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { requireSuperAdmin } from "@/lib/auth/guards";
import {
  generateDeepSeekCategoryLocalization,
  type CategoryLocalizationInput
} from "@/lib/ai/deepseek-category-localization";
import { getAiLocalizationSettings } from "@/lib/settings/ai-localization-settings";

function readString(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function readBoolean(formData: FormData, key: string, fallback = false) {
  const value = readString(formData.get(key));
  if (!value) return fallback;
  return value === "true";
}

function readLocale(value: string): Locale | null {
  return routing.locales.includes(value as Locale) ? value as Locale : null;
}

export async function generateCategoryLocalizationDraft(formData: FormData) {
  await requireSuperAdmin("/admin/categories");

  const sourceLocale = readLocale(readString(formData.get("sourceLocale")));
  if (!sourceLocale) {
    return { ok: false, error: "请选择有效的源语言。" };
  }

  const input: CategoryLocalizationInput = {
    sourceLocale,
    source: {
      name: readString(formData.get("sourceName")),
      description: readString(formData.get("sourceDescription"))
    },
    generateSlug: readBoolean(formData, "generateSlug", true)
  };

  if (!input.source.name) {
    return { ok: false, error: "请先填写源分类名称。" };
  }

  try {
    const settings = await getAiLocalizationSettings();
    const draft = await generateDeepSeekCategoryLocalization(settings, input);

    await writeAuditLog({
      action: "generate_category_ai_localization",
      entityType: "category",
      entityId: "draft",
      entityLabel: input.source.name,
      after: {
        sourceLocale,
        model: settings.deepseek.model,
        generatedSlugs: Object.fromEntries(draft.translations.map((item) => [item.locale, item.slug])),
        generatedLocales: draft.translations.map((item) => item.locale),
        hasSourceDescription: Boolean(input.source.description)
      }
    });

    return { ok: true, draft };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "AI 生成失败，请稍后再试。"
    };
  }
}
