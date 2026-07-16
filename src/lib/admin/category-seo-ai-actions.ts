"use server";

import { routing, type Locale } from "@/i18n/routing";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { requireSuperAdmin } from "@/lib/auth/guards";
import {
  generateDeepSeekCategorySeo,
  type CategorySeoDraftInput
} from "@/lib/ai/deepseek-category-seo";
import { getAiLocalizationSettings } from "@/lib/settings/ai-localization-settings";

function readString(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

export async function generateCategorySeoDraft(formData: FormData) {
  await requireSuperAdmin("/admin/categories");

  const input: CategorySeoDraftInput = {
    slug: readString(formData.get("slug")),
    locales: routing.locales.map((locale) => ({
      locale,
      name: readString(formData.get(`category_${locale}_name`)),
      description: readString(formData.get(`category_${locale}_description`))
    }))
  };

  if (!input.locales.some((item) => item.name)) {
    return { ok: false, error: "请先填写至少一个分类名称。" };
  }

  try {
    const settings = await getAiLocalizationSettings();
    const draft = await generateDeepSeekCategorySeo(settings, input);

    await writeAuditLog({
      action: "generate_category_ai_seo",
      entityType: "category",
      entityId: "draft",
      entityLabel: input.slug || input.locales.find((item) => item.name)?.name || "category-seo-draft",
      after: {
        model: settings.deepseek.model,
        generatedLocales: routing.locales.filter((locale: Locale) => Boolean(draft.locales[locale])),
        warnings: draft.warnings,
        hasSlug: Boolean(input.slug)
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
