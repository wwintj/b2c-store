import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  isValidGa4MeasurementId,
  normalizeGa4MeasurementId,
  parseGoogleSearchConsoleVerificationCode
} from "@/lib/settings/google-integrations-utils";

export const googleIntegrationsSettingKey = "google_integrations_settings";

export type GoogleIntegrationsSettings = {
  searchConsole: {
    verificationCode: string;
  };
  analytics: {
    enabled: boolean;
    measurementId: string;
    trackAdminVisits: boolean;
  };
  productStructuredData: {
    mode: "auto" | "inquiry" | "ecommerce";
    enableProductJsonLd: boolean;
    enableMerchantListingFields: boolean;
  };
};

export const defaultGoogleIntegrationsSettings: GoogleIntegrationsSettings = {
  searchConsole: {
    verificationCode: ""
  },
  analytics: {
    enabled: false,
    measurementId: "",
    trackAdminVisits: false
  },
  productStructuredData: {
    mode: "auto",
    enableProductJsonLd: true,
    enableMerchantListingFields: false
  }
};

function readObject(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function readBoolean(value: unknown, fallback = false) {
  return typeof value === "boolean" ? value : fallback;
}

function readStructuredDataMode(value: unknown): GoogleIntegrationsSettings["productStructuredData"]["mode"] {
  return value === "inquiry" || value === "ecommerce" || value === "auto" ? value : "auto";
}

export function normalizeGoogleIntegrationsSettings(value: Prisma.JsonValue | undefined): GoogleIntegrationsSettings {
  const record = readObject(value);
  const searchConsole = readObject(record.searchConsole);
  const analytics = readObject(record.analytics);
  const productStructuredData = readObject(record.productStructuredData);
  const measurementId = normalizeGa4MeasurementId(readString(analytics.measurementId));

  return {
    searchConsole: {
      verificationCode: parseGoogleSearchConsoleVerificationCode(readString(searchConsole.verificationCode))
    },
    analytics: {
      enabled: readBoolean(analytics.enabled, defaultGoogleIntegrationsSettings.analytics.enabled),
      measurementId: isValidGa4MeasurementId(measurementId) ? measurementId : "",
      trackAdminVisits: readBoolean(analytics.trackAdminVisits, defaultGoogleIntegrationsSettings.analytics.trackAdminVisits)
    },
    productStructuredData: {
      mode: readStructuredDataMode(productStructuredData.mode),
      enableProductJsonLd: readBoolean(productStructuredData.enableProductJsonLd, defaultGoogleIntegrationsSettings.productStructuredData.enableProductJsonLd),
      enableMerchantListingFields: readBoolean(productStructuredData.enableMerchantListingFields, defaultGoogleIntegrationsSettings.productStructuredData.enableMerchantListingFields)
    }
  };
}

export async function getGoogleIntegrationsSettings() {
  noStore();

  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: googleIntegrationsSettingKey },
      select: { value: true }
    });

    return normalizeGoogleIntegrationsSettings(setting?.value);
  } catch {
    return defaultGoogleIntegrationsSettings;
  }
}
