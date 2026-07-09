"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { prisma } from "@/lib/prisma";
import { isBuiltInLocale, type BuiltInLocale } from "@/lib/site-languages";
import {
  siteLanguageSettingsKey,
  type SiteLanguageSettings
} from "@/lib/settings/site-language-settings";

export async function updateSiteLanguageSettings(formData: FormData) {
  await requireSuperAdmin("/admin/settings/languages");
  const enabledLocales = formData.getAll("enabledLocales").map(String).filter(isBuiltInLocale);
  const uniqueEnabled = Array.from(new Set(enabledLocales)) as BuiltInLocale[];
  if (!uniqueEnabled.length) return { ok: false, error: "no_enabled_locale" };

  const defaultInput = String(formData.get("defaultLocale") ?? "");
  if (!isBuiltInLocale(defaultInput)) return { ok: false, error: "invalid_default_locale" };
  if (!uniqueEnabled.includes(defaultInput)) return { ok: false, error: "default_locale_disabled" };

  const settings: SiteLanguageSettings = {
    defaultLocale: defaultInput,
    enabledLocales: uniqueEnabled,
    updatedAt: new Date().toISOString()
  };

  await prisma.systemSetting.upsert({
    where: { key: siteLanguageSettingsKey },
    update: {
      value: settings,
      description: "Controls enabled storefront locales and the default locale."
    },
    create: {
      key: siteLanguageSettingsKey,
      value: settings,
      description: "Controls enabled storefront locales and the default locale."
    }
  });

  await writeAuditLog({
    action: "update_site_language_settings",
    entityType: "settings",
    entityId: siteLanguageSettingsKey,
    entityLabel: "语言设置",
    after: settings
  });

  revalidatePath("/admin/settings/languages");
  revalidatePath("/", "layout");
  return { ok: true };
}
