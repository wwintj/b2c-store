import "server-only";

import { requireSuperAdmin } from "@/lib/auth/guards";
import { getSeoSettings, normalizeSiteUrl } from "@/lib/seo/seo-settings";
import { getSearchEngineSubmissionSettings } from "@/lib/seo/search-engine-submission-settings";
import { getCookieConsentSettings } from "@/lib/settings/cookie-consent-settings";
import { getGoogleIntegrationsSettings } from "@/lib/settings/google-integrations-settings";
import { getLegalPagesSettings } from "@/lib/settings/legal-pages-settings";

export type SeoLiveCheckStatus = "passed" | "warning" | "failed" | "skipped";

export type SeoLiveCheckItem = {
  id: string;
  label: string;
  status: SeoLiveCheckStatus;
  url?: string;
  httpStatus?: number;
  details?: string;
  suggestion?: string;
  durationMs?: number;
};

export type SeoLiveChecksResult = {
  checkedAt: string;
  siteUrl: string;
  passed: number;
  warnings: number;
  failed: number;
  skipped: number;
  total: number;
  items: SeoLiveCheckItem[];
};

type FetchTextResult = {
  ok: boolean;
  url: string;
  status?: number;
  text?: string;
  error?: string;
  durationMs: number;
};

const liveCheckUserAgent = "B2C-Store-SEO-Live-Checks/1.0";
const maxTextBytes = 2 * 1024 * 1024;
const timeoutMs = 8000;

function absoluteUrl(pathOrUrl: string, siteUrl: string) {
  if (pathOrUrl.startsWith("http://") || pathOrUrl.startsWith("https://")) {
    return normalizeSameSiteUrl(pathOrUrl, siteUrl);
  }
  return `${siteUrl}${pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`}`;
}

function normalizeSameSiteUrl(value: string, siteUrl: string) {
  try {
    const base = new URL(siteUrl);
    const url = new URL(value);
    return url.origin === base.origin ? url.toString() : "";
  } catch {
    return "";
  }
}

function countMatches(value: string, pattern: RegExp) {
  return value.match(pattern)?.length ?? 0;
}

function maskIndexNowUrl(siteUrl: string, key: string) {
  return key ? `${siteUrl}/<indexnow-key>.txt` : undefined;
}

function safeStatus(status: SeoLiveCheckStatus, label: string, overrides: Omit<SeoLiveCheckItem, "id" | "label" | "status"> = {}): SeoLiveCheckItem {
  return {
    id: label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    label,
    status,
    ...overrides
  };
}

function summarize(items: SeoLiveCheckItem[], siteUrl: string): SeoLiveChecksResult {
  return {
    checkedAt: new Date().toISOString(),
    siteUrl,
    passed: items.filter((item) => item.status === "passed").length,
    warnings: items.filter((item) => item.status === "warning").length,
    failed: items.filter((item) => item.status === "failed").length,
    skipped: items.filter((item) => item.status === "skipped").length,
    total: items.length,
    items
  };
}

async function fetchText(url: string): Promise<FetchTextResult> {
  const startedAt = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      cache: "no-store",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "user-agent": liveCheckUserAgent,
        accept: "text/html,text/plain,application/xml,text/xml,*/*;q=0.8"
      }
    });
    const text = (await response.text()).slice(0, maxTextBytes);
    return {
      ok: response.ok,
      url,
      status: response.status,
      text,
      durationMs: Date.now() - startedAt
    };
  } catch (error) {
    const aborted = error instanceof Error && error.name === "AbortError";
    return {
      ok: false,
      url,
      error: aborted ? "Request timed out." : "Request failed.",
      durationMs: Date.now() - startedAt
    };
  } finally {
    clearTimeout(timeout);
  }
}

function checkSitemap(result: FetchTextResult): SeoLiveCheckItem {
  if (!result.ok) {
    return safeStatus("failed", "sitemap.xml", {
      url: result.url,
      httpStatus: result.status,
      durationMs: result.durationMs,
      details: result.status ? `sitemap.xml is not reachable. HTTP ${result.status}.` : result.error,
      suggestion: "確認 /sitemap.xml 路由可公開訪問，並檢查 VPS / Next.js 日誌。"
    });
  }

  const text = result.text || "";
  const hasSitemapStructure = /<urlset[\s>]/i.test(text) || /<sitemapindex[\s>]/i.test(text);
  if (!hasSitemapStructure) {
    return safeStatus("warning", "sitemap.xml", {
      url: result.url,
      httpStatus: result.status,
      durationMs: result.durationMs,
      details: "sitemap.xml is reachable, but no urlset or sitemapindex was detected.",
      suggestion: "檢查 sitemap XML 輸出是否被錯誤頁、HTML 或空內容替代。"
    });
  }

  const urlCount = countMatches(text, /<url\b/gi);
  const sitemapCount = countMatches(text, /<sitemap\b/gi);
  return safeStatus("passed", "sitemap.xml", {
    url: result.url,
    httpStatus: result.status,
    durationMs: result.durationMs,
    details: sitemapCount
      ? `sitemap.xml is reachable. Found ${sitemapCount} sitemap entries.`
      : `sitemap.xml is reachable. Found ${urlCount} URLs.`
  });
}

function checkRobots(result: FetchTextResult, siteUrl: string): SeoLiveCheckItem {
  if (!result.ok) {
    return safeStatus("failed", "robots.txt", {
      url: result.url,
      httpStatus: result.status,
      durationMs: result.durationMs,
      details: result.status ? `robots.txt is not reachable. HTTP ${result.status}.` : result.error,
      suggestion: "確認 /robots.txt 路由可公開訪問。"
    });
  }

  const text = result.text || "";
  const hasUserAgent = /(^|\n)\s*user-agent\s*:/i.test(text);
  const sitemapMatch = text.match(/(^|\n)\s*sitemap\s*:\s*(\S+)/i);
  const sitemapUrl = sitemapMatch?.[2] || "";
  const expected = `${siteUrl}/sitemap.xml`;
  if (!hasUserAgent || !sitemapMatch) {
    return safeStatus("warning", "robots.txt", {
      url: result.url,
      httpStatus: result.status,
      durationMs: result.durationMs,
      details: !sitemapMatch
        ? "robots.txt is reachable, but Sitemap directive is missing."
        : "robots.txt is reachable, but User-agent directive is missing.",
      suggestion: "建議 robots.txt 同時包含 User-agent 和 Sitemap directive。"
    });
  }

  const sitemapMatchesSite = sitemapUrl.replace(/\/+$/g, "") === expected;
  return safeStatus(sitemapMatchesSite ? "passed" : "warning", "robots.txt", {
    url: result.url,
    httpStatus: result.status,
    durationMs: result.durationMs,
    details: sitemapMatchesSite
      ? "robots.txt is reachable and includes a Sitemap directive."
      : "robots.txt is reachable, but Sitemap directive does not point to the current site sitemap.",
    suggestion: sitemapMatchesSite ? undefined : "確認 robots.txt 的 Sitemap 指向目前站點的 /sitemap.xml。"
  });
}

function checkIndexNow(result: FetchTextResult | null, siteUrl: string, enabled: boolean, key: string): SeoLiveCheckItem {
  if (!enabled) {
    return safeStatus("skipped", "IndexNow key file", {
      details: "IndexNow is disabled.",
      suggestion: "如需即時通知 Bing / Yandex URL 更新，可在 Search Engines 頁啟用 IndexNow。"
    });
  }

  if (!key) {
    return safeStatus("warning", "IndexNow key file", {
      details: "IndexNow is enabled, but key is missing.",
      suggestion: "請先在 Search Engines 頁生成或填寫 IndexNow key。"
    });
  }

  if (!result?.ok) {
    return safeStatus("failed", "IndexNow key file", {
      url: maskIndexNowUrl(siteUrl, key),
      httpStatus: result?.status,
      durationMs: result?.durationMs,
      details: result?.status ? `IndexNow key file is not reachable. HTTP ${result.status}.` : result?.error,
      suggestion: "確認 key file 路由公開可訪問，且 IndexNow 已啟用。"
    });
  }

  const matches = (result.text || "").trim() === key;
  return safeStatus(matches ? "passed" : "failed", "IndexNow key file", {
    url: maskIndexNowUrl(siteUrl, key),
    httpStatus: result.status,
    durationMs: result.durationMs,
    details: matches
      ? "IndexNow key file is reachable and matches the configured key."
      : "IndexNow key file is reachable, but its content does not match the configured key.",
    suggestion: matches ? undefined : "請重新生成 / 保存 IndexNow key，並確認 key file 返回純文本 key。"
  });
}

function policyUrl(customUrl: string, fallbackPath: string, siteUrl: string) {
  if (customUrl) {
    return absoluteUrl(customUrl, siteUrl);
  }
  if (!fallbackPath) {
    return "";
  }
  return absoluteUrl(fallbackPath, siteUrl);
}

function checkPolicyPage({
  label,
  result,
  enabled
}: {
  label: string;
  result: FetchTextResult | null;
  enabled: boolean;
}): SeoLiveCheckItem {
  if (!enabled || !result) {
    return safeStatus("skipped", label, {
      details: `${label} is disabled or no same-site URL is configured.`,
      suggestion: "如需合規頁面，請在 Legal Pages 或 Cookie Consent 中啟用並配置站內 URL。"
    });
  }

  if (!result.ok) {
    return safeStatus("failed", label, {
      url: result.url,
      httpStatus: result.status,
      durationMs: result.durationMs,
      details: result.status ? `${label} is not reachable. HTTP ${result.status}.` : result.error,
      suggestion: "確認法律頁面已啟用且前台 URL 可公開訪問。"
    });
  }

  const textLength = (result.text || "").replace(/\s+/g, "").length;
  return safeStatus(textLength > 500 ? "passed" : "warning", label, {
    url: result.url,
    httpStatus: result.status,
    durationMs: result.durationMs,
    details: textLength > 500
      ? `${label} is reachable and returned readable HTML.`
      : `${label} is reachable, but content looks very short.`,
    suggestion: textLength > 500 ? undefined : "確認頁面不是空白頁、錯誤頁或內容過短。"
  });
}

function attrValue(tag: string, attr: string) {
  const match = tag.match(new RegExp(`\\b${attr}\\s*=\\s*["']([^"']+)["']`, "i"));
  return match?.[1] || "";
}

function metaPresent(html: string, name: string, content: string) {
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  return tags.some((tag) => (
    attrValue(tag, "name").toLowerCase() === name.toLowerCase() &&
    attrValue(tag, "content").trim() === content.trim()
  ));
}

function checkVerification(htmlResult: FetchTextResult, label: string, metaName: string, configuredValue: string): SeoLiveCheckItem {
  if (!configuredValue) {
    return safeStatus("skipped", label, {
      details: `${label} is not configured.`
    });
  }

  if (!htmlResult.ok) {
    return safeStatus("failed", label, {
      url: htmlResult.url,
      httpStatus: htmlResult.status,
      durationMs: htmlResult.durationMs,
      details: htmlResult.status ? `Homepage fetch failed. HTTP ${htmlResult.status}.` : htmlResult.error,
      suggestion: "先修復首頁可訪問性，再驗證搜索引擎 meta。"
    });
  }

  const found = metaPresent(htmlResult.text || "", metaName, configuredValue);
  return safeStatus(found ? "passed" : "failed", label, {
    url: htmlResult.url,
    httpStatus: htmlResult.status,
    durationMs: htmlResult.durationMs,
    details: found
      ? `${label} meta was found in homepage HTML.`
      : `${label} is configured, but the configured value was not found in homepage HTML.`,
    suggestion: found ? undefined : "確認首頁 metadata 是否輸出對應 verification meta，並重新部署最新代碼。"
  });
}

function checkCanonical(htmlResult: FetchTextResult, siteUrl: string): SeoLiveCheckItem {
  if (!htmlResult.ok) {
    return safeStatus("failed", "Homepage canonical", {
      url: htmlResult.url,
      httpStatus: htmlResult.status,
      durationMs: htmlResult.durationMs,
      details: htmlResult.status ? `Homepage fetch failed. HTTP ${htmlResult.status}.` : htmlResult.error,
      suggestion: "先修復首頁可訪問性，再檢查 canonical。"
    });
  }

  const html = htmlResult.text || "";
  const canonicalTag = (html.match(/<link\b[^>]*rel=["']canonical["'][^>]*>/i) || html.match(/<link\b[^>]*href=["'][^"']+["'][^>]*rel=["']canonical["'][^>]*>/i))?.[0] || "";
  const href = canonicalTag ? attrValue(canonicalTag, "href") : "";
  const valid = Boolean(href && (href.startsWith(siteUrl) || /^https?:\/\//i.test(href)));
  return safeStatus(valid ? "passed" : "warning", "Homepage canonical", {
    url: htmlResult.url,
    httpStatus: htmlResult.status,
    durationMs: htmlResult.durationMs,
    details: valid ? "Homepage canonical link was found." : "Homepage canonical link was not found.",
    suggestion: valid ? undefined : "確認首頁 metadata alternates.canonical 是否正常輸出。"
  });
}

function checkHreflang(htmlResult: FetchTextResult): SeoLiveCheckItem {
  if (!htmlResult.ok) {
    return safeStatus("failed", "Homepage hreflang", {
      url: htmlResult.url,
      httpStatus: htmlResult.status,
      durationMs: htmlResult.durationMs,
      details: htmlResult.status ? `Homepage fetch failed. HTTP ${htmlResult.status}.` : htmlResult.error,
      suggestion: "先修復首頁可訪問性，再檢查 hreflang。"
    });
  }

  const html = htmlResult.text || "";
  const count = countMatches(html, /\bhreflang\s*=/gi);
  const hasDefault = /\bhreflang\s*=\s*["']x-default["']/i.test(html);
  return safeStatus(count >= 2 ? "passed" : "warning", "Homepage hreflang", {
    url: htmlResult.url,
    httpStatus: htmlResult.status,
    durationMs: htmlResult.durationMs,
    details: count >= 2
      ? `Homepage hreflang tags were found. Found ${count} hreflang links${hasDefault ? " including x-default" : ""}.`
      : count === 1
        ? "Only one homepage hreflang tag was found."
        : "Homepage hreflang tags were not found.",
    suggestion: count >= 2 ? undefined : "確認多語言 metadata alternates.languages 是否正常輸出。"
  });
}

export async function buildSeoLiveChecks(): Promise<SeoLiveChecksResult> {
  await requireSuperAdmin("/admin/seo");

  const [seoSettings, searchSettings, googleSettings, cookieSettings, legalSettings] = await Promise.all([
    getSeoSettings(),
    getSearchEngineSubmissionSettings(),
    getGoogleIntegrationsSettings(),
    getCookieConsentSettings(),
    getLegalPagesSettings()
  ]);
  const siteUrl = normalizeSiteUrl(seoSettings.siteUrl);

  if (!siteUrl) {
    return summarize([
      safeStatus("failed", "Site URL", {
        details: "Site URL is missing or invalid.",
        suggestion: "請先在 SEO 設置中配置 http/https 站點 URL。"
      })
    ], "");
  }

  const sitemapUrl = `${siteUrl}/sitemap.xml`;
  const robotsUrl = `${siteUrl}/robots.txt`;
  const homepageUrl = `${siteUrl}/`;
  const indexNowUrl = searchSettings.indexNow.enabled && searchSettings.indexNow.key
    ? `${siteUrl}/${searchSettings.indexNow.key}.txt`
    : "";
  const privacyUrl = legalSettings.enabled && legalSettings.privacyPolicy.enabled
    ? policyUrl(cookieSettings.privacyPolicyUrl, "/privacy-policy", siteUrl)
    : policyUrl(cookieSettings.privacyPolicyUrl, "", siteUrl);
  const cookieUrl = legalSettings.enabled && legalSettings.cookiePolicy.enabled
    ? policyUrl(cookieSettings.cookiePolicyUrl, "/cookie-policy", siteUrl)
    : policyUrl(cookieSettings.cookiePolicyUrl, "", siteUrl);

  const [sitemapResult, robotsResult, indexNowResult, privacyResult, cookieResult, homepageResult] = await Promise.all([
    fetchText(sitemapUrl),
    fetchText(robotsUrl),
    indexNowUrl ? fetchText(indexNowUrl) : Promise.resolve(null),
    privacyUrl ? fetchText(privacyUrl) : Promise.resolve(null),
    cookieUrl ? fetchText(cookieUrl) : Promise.resolve(null),
    fetchText(homepageUrl)
  ]);

  const items = [
    checkSitemap(sitemapResult),
    checkRobots(robotsResult, siteUrl),
    checkIndexNow(indexNowResult, siteUrl, searchSettings.indexNow.enabled, searchSettings.indexNow.key),
    checkPolicyPage({
      label: "Privacy Policy URL",
      result: privacyResult,
      enabled: Boolean(privacyUrl)
    }),
    checkPolicyPage({
      label: "Cookie Policy URL",
      result: cookieResult,
      enabled: Boolean(cookieUrl)
    }),
    checkVerification(homepageResult, "Google verification meta", "google-site-verification", googleSettings.searchConsole.verificationCode),
    checkVerification(homepageResult, "Bing verification meta", "msvalidate.01", searchSettings.verification.bing),
    checkVerification(homepageResult, "Yandex verification meta", "yandex-verification", searchSettings.verification.yandex),
    checkVerification(homepageResult, "Baidu verification meta", "baidu-site-verification", searchSettings.verification.baidu),
    checkCanonical(homepageResult, siteUrl),
    checkHreflang(homepageResult)
  ];

  return summarize(items, siteUrl);
}
