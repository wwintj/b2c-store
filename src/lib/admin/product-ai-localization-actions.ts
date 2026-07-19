"use server";

import { routing, type Locale } from "@/i18n/routing";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { requireSuperAdmin } from "@/lib/auth/guards";
import {
  generateDeepSeekProductLocalization,
  type ProductLocalizationInput
} from "@/lib/ai/deepseek-product-localization";
import { getAiLocalizationSettings } from "@/lib/settings/ai-localization-settings";

function readString(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function readLocale(value: string): Locale | null {
  return routing.locales.includes(value as Locale) ? value as Locale : null;
}

function readProductType(value: string) {
  return ["PHYSICAL", "DIGITAL", "SERVICE"].includes(value) ? value : "PHYSICAL";
}

export async function generateProductLocalizationDraft(formData: FormData) {
  await requireSuperAdmin("/admin/products");

  const sourceLocale = readLocale(readString(formData.get("sourceLocale")));
  if (!sourceLocale) {
    return { ok: false, error: "请选择有效的源语言。" };
  }

  const input: ProductLocalizationInput = {
    sourceLocale,
    productType: readProductType(readString(formData.get("productType"))),
    source: {
      name: readString(formData.get("sourceName")),
      shortDescription: readString(formData.get("sourceShortDescription")),
      description: readString(formData.get("sourceDescription"))
    }
  };

  if (!input.source.name) {
    return { ok: false, error: "请先填写源产品标题。" };
  }

  try {
    const settings = await getAiLocalizationSettings();
    const draft = await generateDeepSeekProductLocalization(settings, input);

    await writeAuditLog({
      action: "generate_product_ai_localization",
      entityType: "product",
      entityId: "draft",
      entityLabel: input.source.name,
      after: {
        sourceLocale,
        productType: input.productType,
        model: settings.deepseek.model,
        generatedSlugs: Object.fromEntries(draft.translations.map((item) => [item.locale, item.slug])),
        generatedLocales: draft.translations.map((item) => item.locale),
        hasSourceShortDescription: Boolean(input.source.shortDescription),
        hasSourceDescription: Boolean(input.source.description),
        hasSeoSuggestions: draft.translations.every((item) => Boolean(item.seoTitle && item.metaDescription)),
        hasImageAltSuggestions: draft.imageAltSuggestions.length > 0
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
