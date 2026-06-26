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
};

export const defaultGoogleIntegrationsSettings: GoogleIntegrationsSettings = {
  searchConsole: {
    verificationCode: ""
  },
  analytics: {
    enabled: false,
    measurementId: "",
    trackAdminVisits: false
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

export function normalizeGoogleIntegrationsSettings(value: Prisma.JsonValue | undefined): GoogleIntegrationsSettings {
  const record = readObject(value);
  const searchConsole = readObject(record.searchConsole);
  const analytics = readObject(record.analytics);
  const measurementId = normalizeGa4MeasurementId(readString(analytics.measurementId));

  return {
    searchConsole: {
      verificationCode: parseGoogleSearchConsoleVerificationCode(readString(searchConsole.verificationCode))
    },
    analytics: {
      enabled: readBoolean(analytics.enabled, defaultGoogleIntegrationsSettings.analytics.enabled),
      measurementId: isValidGa4MeasurementId(measurementId) ? measurementId : "",
      trackAdminVisits: readBoolean(analytics.trackAdminVisits, defaultGoogleIntegrationsSettings.analytics.trackAdminVisits)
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
