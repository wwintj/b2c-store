import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const cookieConsentSettingKey = "cookie_consent_settings";

export type CookieConsentSettings = {
  enabled: boolean;
  version: number;
  position: "bottom";
  showRejectButton: boolean;
  showManageButton: boolean;
  privacyPolicyUrl: string;
  cookiePolicyUrl: string;
  categories: {
    necessary: {
      enabled: true;
    };
    analytics: {
      enabled: boolean;
      defaultAccepted: boolean;
    };
    marketing: {
      enabled: boolean;
      defaultAccepted: boolean;
    };
  };
};

export const defaultCookieConsentSettings: CookieConsentSettings = {
  enabled: false,
  version: 1,
  position: "bottom",
  showRejectButton: true,
  showManageButton: true,
  privacyPolicyUrl: "",
  cookiePolicyUrl: "",
  categories: {
    necessary: {
      enabled: true
    },
    analytics: {
      enabled: true,
      defaultAccepted: false
    },
    marketing: {
      enabled: false,
      defaultAccepted: false
    }
  }
};

function readObject(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function readBoolean(value: unknown, fallback = false) {
  return typeof value === "boolean" ? value : fallback;
}

function readPositiveInteger(value: unknown, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function normalizeCookieConsentSettings(value: Prisma.JsonValue | undefined): CookieConsentSettings {
  const record = readObject(value);
  const categories = readObject(record.categories);
  const analytics = readObject(categories.analytics);
  const marketing = readObject(categories.marketing);

  return {
    enabled: readBoolean(record.enabled, defaultCookieConsentSettings.enabled),
    version: readPositiveInteger(record.version, defaultCookieConsentSettings.version),
    position: "bottom",
    showRejectButton: readBoolean(record.showRejectButton, defaultCookieConsentSettings.showRejectButton),
    showManageButton: readBoolean(record.showManageButton, defaultCookieConsentSettings.showManageButton),
    privacyPolicyUrl: readString(record.privacyPolicyUrl),
    cookiePolicyUrl: readString(record.cookiePolicyUrl),
    categories: {
      necessary: {
        enabled: true
      },
      analytics: {
        enabled: readBoolean(analytics.enabled, defaultCookieConsentSettings.categories.analytics.enabled),
        defaultAccepted: readBoolean(analytics.defaultAccepted, defaultCookieConsentSettings.categories.analytics.defaultAccepted)
      },
      marketing: {
        enabled: readBoolean(marketing.enabled, defaultCookieConsentSettings.categories.marketing.enabled),
        defaultAccepted: readBoolean(marketing.defaultAccepted, defaultCookieConsentSettings.categories.marketing.defaultAccepted)
      }
    }
  };
}

export async function getCookieConsentSettings() {
  noStore();

  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: cookieConsentSettingKey },
      select: { value: true }
    });

    return normalizeCookieConsentSettings(setting?.value);
  } catch {
    return defaultCookieConsentSettings;
  }
}
