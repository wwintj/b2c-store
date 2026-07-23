"use server";

import { revalidatePath } from "next/cache";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import {
  cookieConsentSettingKey,
  type CookieConsentSettings
} from "@/lib/settings/cookie-consent-settings";

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function checkbox(formData: FormData, key: string) {
  return text(formData.get(key)) === "true";
}

function positiveInteger(value: string) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function validOptionalUrl(value: string) {
  if (!value) return true;
  if (value.startsWith("/")) return !value.startsWith("//");
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export async function saveCookieConsentSettings(formData: FormData) {
  await requireSuperAdmin("/admin/content/legal/cookie-consent");

  const version = positiveInteger(text(formData.get("version")));
  const privacyPolicyUrl = text(formData.get("privacyPolicyUrl"));
  const cookiePolicyUrl = text(formData.get("cookiePolicyUrl"));

  if (!version) {
    return { ok: false, error: "invalid_version" as const };
  }

  if (!validOptionalUrl(privacyPolicyUrl)) {
    return { ok: false, error: "invalid_privacy_policy_url" as const };
  }

  if (!validOptionalUrl(cookiePolicyUrl)) {
    return { ok: false, error: "invalid_cookie_policy_url" as const };
  }

  const settings: CookieConsentSettings = {
    enabled: checkbox(formData, "enabled"),
    version,
    position: "bottom",
    showRejectButton: checkbox(formData, "showRejectButton"),
    showManageButton: checkbox(formData, "showManageButton"),
    privacyPolicyUrl,
    cookiePolicyUrl,
    categories: {
      necessary: {
        enabled: true
      },
      analytics: {
        enabled: checkbox(formData, "analyticsEnabled"),
        defaultAccepted: checkbox(formData, "analyticsDefaultAccepted")
      },
      marketing: {
        enabled: checkbox(formData, "marketingEnabled"),
        defaultAccepted: checkbox(formData, "marketingDefaultAccepted")
      }
    }
  };

  await prisma.systemSetting.upsert({
    where: { key: cookieConsentSettingKey },
    update: {
      value: settings,
      description: "Controls storefront cookie consent banner and analytics consent behavior."
    },
    create: {
      key: cookieConsentSettingKey,
      value: settings,
      description: "Controls storefront cookie consent banner and analytics consent behavior."
    }
  });

  revalidatePath("/admin/content/legal/cookie-consent");
  revalidatePath("/");
  revalidatePath("/blog");
  revalidatePath("/products");

  await writeAuditLog({
    action: "update_cookie_consent_settings",
    entityType: "settings",
    entityId: cookieConsentSettingKey,
    entityLabel: "Cookie Consent",
    after: {
      enabled: settings.enabled,
      version: settings.version,
      analyticsEnabled: settings.categories.analytics.enabled,
      marketingEnabled: settings.categories.marketing.enabled
    }
  });

  return { ok: true as const };
}
