"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { getSeoSettings } from "@/lib/seo/seo-settings";
import {
  getSearchEngineSubmissionSettings,
  isValidIndexNowKey,
  normalizeIndexNowKey,
  parseVerificationContent,
  saveSearchEngineSubmissionSettings,
  searchEngineSubmissionSettingKey,
  type SearchEngineSubmissionSettings
} from "@/lib/seo/search-engine-submission-settings";
import { isBlockedLifecyclePath, normalizeLifecyclePath } from "@/lib/seo/url-lifecycle-types";

type ActionResult = {
  ok: boolean;
  error?: string;
};

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function checkbox(formData: FormData, key: string) {
  return text(formData.get(key)) === "true";
}

function generateIndexNowKey() {
  return randomBytes(32).toString("base64url").replace(/-/g, "_").slice(0, 48);
}

function siteUrlParts(siteUrl: string) {
  try {
    const url = new URL(siteUrl);
    return {
      origin: url.origin,
      host: url.host
    };
  } catch {
    return null;
  }
}

function normalizeSubmissionPath(input: string, siteOrigin: string) {
  const raw = input.trim();
  if (!raw) return "";
  if (/^(javascript|data|file):/i.test(raw)) return "";

  if (raw.startsWith("http://") || raw.startsWith("https://")) {
    try {
      const url = new URL(raw);
      if (url.origin !== siteOrigin) {
        return "";
      }
      return normalizeLifecyclePath(url.pathname);
    } catch {
      return "";
    }
  }

  return normalizeLifecyclePath(raw);
}

function safeMessage(value: string) {
  return value.replace(/\s+/g, " ").trim().slice(0, 500);
}

function revalidateSearchEngineSubmission() {
  revalidatePath("/admin/seo/search-engines");
  revalidatePath("/admin/seo");
  revalidatePath("/");
}

export async function saveSearchEngineSubmissionSettingsAction(formData: FormData): Promise<ActionResult> {
  await requireSuperAdmin("/admin/seo/search-engines");

  const current = await getSearchEngineSubmissionSettings();
  const key = normalizeIndexNowKey(text(formData.get("indexNowKey")) || current.indexNow.key);
  if (key && !isValidIndexNowKey(key)) {
    return { ok: false, error: "invalid_indexnow_key" };
  }

  const settings: SearchEngineSubmissionSettings = {
    verification: {
      bing: parseVerificationContent(text(formData.get("bingVerification"))),
      yandex: parseVerificationContent(text(formData.get("yandexVerification"))),
      baidu: parseVerificationContent(text(formData.get("baiduVerification")))
    },
    indexNow: {
      enabled: checkbox(formData, "indexNowEnabled"),
      key,
      autoGenerateKey: current.indexNow.autoGenerateKey,
      lastSubmittedAt: current.indexNow.lastSubmittedAt,
      lastSubmission: current.indexNow.lastSubmission
    }
  };

  await saveSearchEngineSubmissionSettings(settings);
  revalidateSearchEngineSubmission();
  await writeAuditLog({
    action: "update_search_engine_submission_settings",
    entityType: "settings",
    entityId: searchEngineSubmissionSettingKey,
    entityLabel: "Search Engine Submission",
    after: {
      bingConfigured: Boolean(settings.verification.bing),
      yandexConfigured: Boolean(settings.verification.yandex),
      baiduConfigured: Boolean(settings.verification.baidu),
      indexNowEnabled: settings.indexNow.enabled,
      indexNowKeyConfigured: Boolean(settings.indexNow.key)
    }
  });

  return { ok: true };
}

export async function generateIndexNowKeyAction(): Promise<ActionResult & { key?: string }> {
  await requireSuperAdmin("/admin/seo/search-engines");
  const current = await getSearchEngineSubmissionSettings();
  const key = generateIndexNowKey();
  await saveSearchEngineSubmissionSettings({
    ...current,
    indexNow: {
      ...current.indexNow,
      key,
      autoGenerateKey: true
    }
  });
  revalidateSearchEngineSubmission();
  await writeAuditLog({
    action: "generate_indexnow_key",
    entityType: "settings",
    entityId: searchEngineSubmissionSettingKey,
    entityLabel: "IndexNow Key",
    after: { keyGenerated: true }
  });

  return { ok: true, key };
}

export async function submitIndexNowUrlAction(formData: FormData): Promise<ActionResult> {
  await requireSuperAdmin("/admin/seo/search-engines");

  const [settings, seoSettings] = await Promise.all([
    getSearchEngineSubmissionSettings(),
    getSeoSettings()
  ]);
  const site = siteUrlParts(seoSettings.siteUrl);
  if (!site) {
    return { ok: false, error: "invalid_site_url" };
  }

  if (!settings.indexNow.enabled) {
    return { ok: false, error: "indexnow_disabled" };
  }

  if (!settings.indexNow.key || !isValidIndexNowKey(settings.indexNow.key)) {
    return { ok: false, error: "missing_indexnow_key" };
  }

  const path = normalizeSubmissionPath(text(formData.get("url")), site.origin);
  if (!path || (path !== "/" && isBlockedLifecyclePath(path))) {
    return { ok: false, error: "invalid_submission_url" };
  }

  const absoluteUrl = `${site.origin}${path}`;
  const keyLocation = `${site.origin}/${settings.indexNow.key}.txt`;
  const submittedAt = new Date().toISOString();

  try {
    const response = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        host: site.host,
        key: settings.indexNow.key,
        keyLocation,
        urlList: [absoluteUrl]
      })
    });
    const responseText = safeMessage(await response.text().catch(() => ""));
    const success = response.ok;
    const message = responseText || (success ? "IndexNow accepted the URL." : response.statusText || "IndexNow submission failed.");
    const nextSettings: SearchEngineSubmissionSettings = {
      ...settings,
      indexNow: {
        ...settings.indexNow,
        lastSubmittedAt: submittedAt,
        lastSubmission: {
          submittedAt,
          urls: [absoluteUrl],
          success,
          status: response.status,
          message
        }
      }
    };

    await saveSearchEngineSubmissionSettings(nextSettings);
    revalidateSearchEngineSubmission();
    await writeAuditLog({
      action: "submit_indexnow_url",
      entityType: "settings",
      entityId: searchEngineSubmissionSettingKey,
      entityLabel: absoluteUrl,
      after: {
        success,
        status: response.status,
        url: absoluteUrl
      }
    });

    return success ? { ok: true } : { ok: false, error: "submission_failed" };
  } catch (error) {
    const message = error instanceof Error ? safeMessage(error.message) : "Network request failed.";
    await saveSearchEngineSubmissionSettings({
      ...settings,
      indexNow: {
        ...settings.indexNow,
        lastSubmittedAt: submittedAt,
        lastSubmission: {
          submittedAt,
          urls: [absoluteUrl],
          success: false,
          status: 0,
          message
        }
      }
    });
    revalidateSearchEngineSubmission();
    return { ok: false, error: "network_error" };
  }
}
