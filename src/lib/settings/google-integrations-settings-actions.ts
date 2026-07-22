"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { prisma } from "@/lib/prisma";
import {
  getGoogleIntegrationsSettings,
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

async function persistGoogleIntegrationsSettings(settings: GoogleIntegrationsSettings) {
  await prisma.systemSetting.upsert({
    where: { key: googleIntegrationsSettingKey },
    update: {
      value: settings,
      description: "Controls Google Search Console verification, GA4 tracking, and product structured data settings."
    },
    create: {
      key: googleIntegrationsSettingKey,
      value: settings,
      description: "Controls Google Search Console verification, GA4 tracking, and product structured data settings."
    }
  });
}

function revalidateGoogleIntegrations() {
  revalidatePath("/admin/seo");
  revalidatePath("/admin/seo/settings");
  revalidatePath("/admin/seo/search-engines");
  revalidatePath("/admin/settings/analytics");
  revalidatePath("/");
  revalidatePath("/products");
  revalidatePath("/blog");
}

export async function saveSearchConsoleSettings(formData: FormData) {
  await requireSuperAdmin("/admin/seo/search-engines");
  const current = await getGoogleIntegrationsSettings();
  const settings: GoogleIntegrationsSettings = {
    ...current,
    searchConsole: {
      verificationCode: parseGoogleSearchConsoleVerificationCode(text(formData.get("googleSearchConsoleVerificationCode")))
    }
  };
  await persistGoogleIntegrationsSettings(settings);
  revalidateGoogleIntegrations();
  await writeAuditLog({
    action: "update_search_console_settings",
    entityType: "settings",
    entityId: googleIntegrationsSettingKey,
    entityLabel: "Google Search Console",
    after: { configured: Boolean(settings.searchConsole.verificationCode) }
  });
  return { ok: true as const };
}

export async function saveAnalyticsSettings(formData: FormData) {
  await requireSuperAdmin("/admin/settings/analytics");
  const current = await getGoogleIntegrationsSettings();
  const measurementId = normalizeGa4MeasurementId(text(formData.get("ga4MeasurementId")));
  const enabled = checkbox(formData, "ga4Enabled");
  if (measurementId && !isValidGa4MeasurementId(measurementId)) {
    return { ok: false, error: "invalid_ga4_measurement_id" as const };
  }
  if (enabled && !measurementId) {
    return { ok: false, error: "missing_ga4_measurement_id" as const };
  }

  const settings: GoogleIntegrationsSettings = {
    ...current,
    analytics: {
      enabled,
      measurementId,
      trackAdminVisits: checkbox(formData, "ga4TrackAdminVisits")
    }
  };
  await persistGoogleIntegrationsSettings(settings);
  revalidateGoogleIntegrations();
  await writeAuditLog({
    action: "update_analytics_settings",
    entityType: "settings",
    entityId: googleIntegrationsSettingKey,
    entityLabel: "数据统计与集成",
    after: settings.analytics
  });
  return { ok: true as const };
}

export async function saveProductStructuredDataSettings(formData: FormData) {
  await requireSuperAdmin("/admin/seo/settings");
  const current = await getGoogleIntegrationsSettings();
  const settings: GoogleIntegrationsSettings = {
    ...current,
    productStructuredData: {
      ...current.productStructuredData,
      mode: structuredDataMode(text(formData.get("productStructuredDataMode"))),
      enableProductJsonLd: checkbox(formData, "enableProductJsonLd")
    }
  };
  await persistGoogleIntegrationsSettings(settings);
  revalidateGoogleIntegrations();
  await writeAuditLog({
    action: "update_product_structured_data_settings",
    entityType: "settings",
    entityId: googleIntegrationsSettingKey,
    entityLabel: "产品结构化数据",
    after: {
      mode: settings.productStructuredData.mode,
      enableProductJsonLd: settings.productStructuredData.enableProductJsonLd
    }
  });
  return { ok: true as const };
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

  await persistGoogleIntegrationsSettings(settings);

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
