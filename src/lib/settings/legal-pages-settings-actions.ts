"use server";

import { revalidatePath } from "next/cache";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { routing, type Locale } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";
import {
  defaultLegalPagesSettings,
  legalPagesSettingKey,
  type LegalPageSettingsEntry,
  type LegalPagesSettings
} from "@/lib/settings/legal-pages-settings";

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function checkbox(formData: FormData, key: string) {
  return text(formData.get(key)) === "true";
}

function localizedFields(formData: FormData, prefix: string, field: "title" | "content", fallback?: Record<Locale, string>) {
  return Object.fromEntries(
    routing.locales.map((locale) => [locale, text(formData.get(`${prefix}_${field}_${locale}`)) || fallback?.[locale] || fallback?.en || ""])
  ) as Record<Locale, string>;
}

function entryFromForm(formData: FormData, prefix: "privacyPolicy" | "cookiePolicy", fallback: LegalPageSettingsEntry): LegalPageSettingsEntry {
  return {
    enabled: checkbox(formData, `${prefix}_enabled`),
    updatedAt: new Date().toISOString(),
    titles: localizedFields(formData, prefix, "title", fallback.titles),
    content: localizedFields(formData, prefix, "content")
  };
}

export async function saveLegalPagesSettings(formData: FormData) {
  await requireSuperAdmin("/admin/settings/legal-pages");

  const settings: LegalPagesSettings = {
    enabled: checkbox(formData, "enabled"),
    privacyPolicy: entryFromForm(formData, "privacyPolicy", defaultLegalPagesSettings.privacyPolicy),
    cookiePolicy: entryFromForm(formData, "cookiePolicy", defaultLegalPagesSettings.cookiePolicy)
  };

  for (const locale of routing.locales) {
    if (!settings.privacyPolicy.titles[locale]) {
      return { ok: false as const, error: "privacy_title_required", locale };
    }
    if (!settings.cookiePolicy.titles[locale]) {
      return { ok: false as const, error: "cookie_title_required", locale };
    }
  }

  await prisma.systemSetting.upsert({
    where: { key: legalPagesSettingKey },
    update: {
      value: settings,
      description: "Controls editable Privacy Policy and Cookie Policy pages."
    },
    create: {
      key: legalPagesSettingKey,
      value: settings,
      description: "Controls editable Privacy Policy and Cookie Policy pages."
    }
  });

  revalidatePath("/admin/settings/legal-pages");
  for (const locale of routing.locales) {
    revalidatePath(`/${locale}/privacy-policy`);
    revalidatePath(`/${locale}/cookie-policy`);
  }
  revalidatePath("/privacy-policy");
  revalidatePath("/cookie-policy");

  await writeAuditLog({
    action: "update_legal_pages_settings",
    entityType: "settings",
    entityId: legalPagesSettingKey,
    entityLabel: "Legal Pages",
    after: {
      enabled: settings.enabled,
      privacyPolicyEnabled: settings.privacyPolicy.enabled,
      cookiePolicyEnabled: settings.cookiePolicy.enabled
    }
  });

  return { ok: true as const };
}
