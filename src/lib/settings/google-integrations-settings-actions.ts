"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { prisma } from "@/lib/prisma";
import {
  googleIntegrationsSettingKey,
  type GoogleIntegrationsSettings
} from "@/lib/settings/google-integrations-settings";
import {
  isValidGa4MeasurementId,
  normalizeGa4MeasurementId,
  parseGoogleSearchConsoleVerificationCode
} from "@/lib/settings/google-integrations-utils";

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function checkbox(formData: FormData, key: string) {
  return text(formData.get(key)) === "true";
}

function structuredDataMode(value: string): GoogleIntegrationsSettings["productStructuredData"]["mode"] {
  return value === "inquiry" || value === "ecommerce" || value === "auto" ? value : "auto";
}

export async function saveGoogleIntegrationsSettings(formData: FormData) {
  await requireSuperAdmin("/admin/seo");

  const verificationCode = parseGoogleSearchConsoleVerificationCode(text(formData.get("googleSearchConsoleVerificationCode")));
  const measurementId = normalizeGa4MeasurementId(text(formData.get("ga4MeasurementId")));
  const analyticsEnabled = checkbox(formData, "ga4Enabled");

  if (measurementId && !isValidGa4MeasurementId(measurementId)) {
    return { ok: false, error: "invalid_ga4_measurement_id" as const };
  }

  if (analyticsEnabled && !measurementId) {
    return { ok: false, error: "missing_ga4_measurement_id" as const };
  }

  const settings: GoogleIntegrationsSettings = {
    searchConsole: {
      verificationCode
    },
    analytics: {
      enabled: analyticsEnabled,
      measurementId,
      trackAdminVisits: checkbox(formData, "ga4TrackAdminVisits")
    },
    productStructuredData: {
      mode: structuredDataMode(text(formData.get("productStructuredDataMode"))),
      enableProductJsonLd: checkbox(formData, "enableProductJsonLd"),
      enableMerchantListingFields: false
    }
  };

  await prisma.systemSetting.upsert({
    where: { key: googleIntegrationsSettingKey },
    update: {
      value: settings,
      description: "Controls Google Search Console verification and GA4 tracking settings."
    },
    create: {
      key: googleIntegrationsSettingKey,
      value: settings,
      description: "Controls Google Search Console verification and GA4 tracking settings."
    }
  });

  revalidatePath("/admin/seo");
  revalidatePath("/");
  revalidatePath("/products");
  revalidatePath("/blog");

  await writeAuditLog({
    action: "update_seo_settings",
    entityType: "settings",
    entityId: googleIntegrationsSettingKey,
    entityLabel: "Google 工具設置",
    after: {
      searchConsoleConfigured: Boolean(settings.searchConsole.verificationCode),
      ga4Enabled: settings.analytics.enabled,
      ga4MeasurementId: settings.analytics.measurementId,
      trackAdminVisits: settings.analytics.trackAdminVisits,
      productStructuredDataMode: settings.productStructuredData.mode,
      enableProductJsonLd: settings.productStructuredData.enableProductJsonLd
    }
  });

  return { ok: true as const };
}
