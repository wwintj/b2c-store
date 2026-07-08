import "server-only";

import {
  isValidIndexNowKey,
  type SearchEngineSubmissionSettings
} from "@/lib/seo/search-engine-submission-settings";

export type IndexNowSubmitResult = {
  status: "submitted" | "skipped" | "failed";
  submittedAt: string;
  submittedUrls: string[];
  submittedCount: number;
  httpStatus?: number;
  reason?: string;
  error?: string;
  message?: string;
};

function safeMessage(value: string) {
  return value.replace(/\s+/g, " ").trim().slice(0, 500);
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

export async function submitUrlsToIndexNow({
  urls,
  settings,
  siteUrl,
  timeoutMs = 7000
}: {
  urls: string[];
  settings: SearchEngineSubmissionSettings;
  siteUrl: string;
  timeoutMs?: number;
}): Promise<IndexNowSubmitResult> {
  const submittedAt = new Date().toISOString();
  const site = siteUrlParts(siteUrl);
  const normalizedUrls = Array.from(new Set(urls.map((url) => url.trim()).filter(Boolean)));

  if (!normalizedUrls.length) {
    return { status: "skipped", reason: "no_urls", submittedAt, submittedUrls: [], submittedCount: 0 };
  }

  if (!site) {
    return { status: "skipped", reason: "invalid_site_url", submittedAt, submittedUrls: [], submittedCount: 0 };
  }

  if (!settings.indexNow.enabled) {
    return { status: "skipped", reason: "indexnow_disabled", submittedAt, submittedUrls: [], submittedCount: 0 };
  }

  if (!settings.indexNow.key || !isValidIndexNowKey(settings.indexNow.key)) {
    return { status: "skipped", reason: "missing_indexnow_key", submittedAt, submittedUrls: [], submittedCount: 0 };
  }

  const sameOriginUrls = normalizedUrls.filter((url) => {
    try {
      return new URL(url).origin === site.origin;
    } catch {
      return false;
    }
  });
  if (!sameOriginUrls.length) {
    return { status: "skipped", reason: "no_same_origin_urls", submittedAt, submittedUrls: [], submittedCount: 0 };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "content-type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        host: site.host,
        key: settings.indexNow.key,
        keyLocation: `${site.origin}/${settings.indexNow.key}.txt`,
        urlList: sameOriginUrls
      })
    });
    const responseText = safeMessage(await response.text().catch(() => ""));
    const message = responseText || (response.ok ? "IndexNow accepted the URLs." : response.statusText || "IndexNow submission failed.");
    return {
      status: response.ok ? "submitted" : "failed",
      submittedAt,
      submittedUrls: sameOriginUrls,
      submittedCount: response.ok ? sameOriginUrls.length : 0,
      httpStatus: response.status,
      message,
      error: response.ok ? undefined : message
    };
  } catch (error) {
    const message = error instanceof Error && error.name === "AbortError"
      ? "IndexNow request timed out."
      : error instanceof Error
        ? safeMessage(error.message)
        : "Network request failed.";
    return {
      status: "failed",
      submittedAt,
      submittedUrls: sameOriginUrls,
      submittedCount: 0,
      httpStatus: 0,
      error: message,
      message
    };
  } finally {
    clearTimeout(timeout);
  }
}
