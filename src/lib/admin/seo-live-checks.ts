import "server-only";

import { requireSuperAdmin } from "@/lib/auth/guards";
import { fetchSeoLiveText } from "@/lib/admin/seo-live-fetch";
import {
  checkCanonical,
  checkHomepage,
  checkHreflang,
  checkRobots,
  liveCheckItem,
  skippedHomepageCheck,
  type FetchTextResult,
  type SeoLiveCheckItem
} from "@/lib/admin/seo-live-check-rules";
import { getSeoSettings, normalizeSiteUrl } from "@/lib/seo/seo-settings";
import { getSearchEngineSubmissionSettings } from "@/lib/seo/search-engine-submission-settings";
import { getCookieConsentSettings } from "@/lib/settings/cookie-consent-settings";
import { getGoogleIntegrationsSettings } from "@/lib/settings/google-integrations-settings";
import { getPublishedPolicySitemapPages } from "@/lib/content/policies";

export type { SeoLiveCheckGroup, SeoLiveCheckItem, SeoLiveCheckStatus } from "@/lib/admin/seo-live-check-rules";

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

function checkSitemap(result: FetchTextResult): SeoLiveCheckItem {
  if (!result.ok) {
    return liveCheckItem("sitemap", "sitemap.xml", "core", "failed", {
      url: result.url,
      httpStatus: result.status,
      durationMs: result.durationMs,
      details: result.error || `sitemap.xml 返回 HTTP ${result.status ?? "未知"}。`,
      suggestion: "请确认 /sitemap.xml 路由可公开访问，并检查部署日志。",
      fixHref: "/admin/seo/settings"
    });
  }

  const text = result.text || "";
  const valid = /<urlset[\s>]/i.test(text) || /<sitemapindex[\s>]/i.test(text);
  const count = (text.match(/<(url|sitemap)\b/gi) || []).length;
  return liveCheckItem("sitemap", "sitemap.xml", "core", valid ? "passed" : "warning", {
    url: result.url,
    httpStatus: result.status,
    durationMs: result.durationMs,
    details: valid ? `sitemap.xml 可访问，共检测到 ${count} 个条目。` : "sitemap.xml 可访问，但没有检测到 urlset 或 sitemapindex。",
    suggestion: valid ? undefined : "请检查 Sitemap XML 是否被错误页、HTML 或空内容替代。",
    fixHref: "/admin/seo/settings"
  });
}

function maskIndexNowUrl(siteUrl: string, key: string) {
  return key ? `${siteUrl}/<indexnow-key>.txt` : undefined;
}

function checkIndexNow(result: FetchTextResult | null, siteUrl: string, enabled: boolean, key: string): SeoLiveCheckItem {
  if (!enabled) {
    return liveCheckItem("indexnow", "IndexNow Key 文件", "search", "skipped", {
      details: "IndexNow 未启用。",
      suggestion: "如需即时通知 Bing / Yandex URL 更新，可在搜索引擎页面启用 IndexNow。",
      fixHref: "/admin/seo/search-engines"
    });
  }
  if (!key) {
    return liveCheckItem("indexnow", "IndexNow Key 文件", "search", "warning", {
      details: "IndexNow 已启用，但 Key 缺失。",
      suggestion: "请先在搜索引擎页面生成或填写 IndexNow Key。",
      fixHref: "/admin/seo/search-engines"
    });
  }
  if (!result?.ok) {
    return liveCheckItem("indexnow", "IndexNow Key 文件", "search", "failed", {
      url: maskIndexNowUrl(siteUrl, key),
      httpStatus: result?.status,
      durationMs: result?.durationMs,
      details: result?.error || `IndexNow Key 文件返回 HTTP ${result?.status ?? "未知"}。`,
      suggestion: "请确认 Key 文件路由可公开访问，且 IndexNow 已启用。",
      fixHref: "/admin/seo/search-engines"
    });
  }
  const matches = (result.text || "").trim() === key;
  return liveCheckItem("indexnow", "IndexNow Key 文件", "search", matches ? "passed" : "failed", {
    url: maskIndexNowUrl(siteUrl, key),
    httpStatus: result.status,
    durationMs: result.durationMs,
    details: matches ? "IndexNow Key 文件可访问且内容匹配。" : "IndexNow Key 文件内容与配置不匹配。",
    suggestion: matches ? undefined : "请重新生成并保存 IndexNow Key。",
    fixHref: "/admin/seo/search-engines"
  });
}

function policyUrl(customUrl: string, fallbackPath: string, siteUrl: string) {
  return customUrl ? absoluteUrl(customUrl, siteUrl) : fallbackPath ? absoluteUrl(fallbackPath, siteUrl) : "";
}

function checkPolicyPage(label: string, id: string, result: FetchTextResult | null, enabled: boolean, fixHref: string): SeoLiveCheckItem {
  if (!enabled || !result) {
    return liveCheckItem(id, label, "compliance", "skipped", {
      details: `${label} 未启用或没有配置同源 URL。`,
      fixHref
    });
  }
  if (!result.ok) {
    return liveCheckItem(id, label, "compliance", "failed", {
      url: result.url,
      httpStatus: result.status,
      durationMs: result.durationMs,
      details: result.error || `${label} 返回 HTTP ${result.status ?? "未知"}。`,
      suggestion: "请确认法律页面已启用且前台 URL 可公开访问。",
      fixHref
    });
  }
  const textLength = (result.text || "").replace(/\s+/g, "").length;
  return liveCheckItem(id, label, "compliance", textLength > 500 ? "passed" : "warning", {
    url: result.url,
    httpStatus: result.status,
    durationMs: result.durationMs,
    details: textLength > 500 ? `${label} 可访问且返回了可读内容。` : `${label} 可访问，但内容看起来过短。`,
    suggestion: textLength > 500 ? undefined : "请确认页面不是空白页、错误页或内容过短。",
    fixHref
  });
}

function attrValue(tag: string, attr: string) {
  return tag.match(new RegExp(`\\b${attr}\\s*=\\s*["']([^"']+)["']`, "i"))?.[1] || "";
}

function checkVerification(result: FetchTextResult, id: string, label: string, metaName: string, configuredValue: string): SeoLiveCheckItem {
  if (!configuredValue) {
    return liveCheckItem(id, label, "search", "skipped", {
      details: `${label} 未配置。`,
      fixHref: "/admin/seo/search-engines"
    });
  }
  const tags = (result.text || "").match(/<meta\b[^>]*>/gi) || [];
  const found = tags.some((tag) => attrValue(tag, "name").toLowerCase() === metaName.toLowerCase() && attrValue(tag, "content").trim() === configuredValue.trim());
  return liveCheckItem(id, label, "search", found ? "passed" : "failed", {
    url: result.url,
    httpStatus: result.status,
    durationMs: result.durationMs,
    details: found ? `${label} 已在首页 HTML 中输出。` : `${label} 已配置，但首页 HTML 中没有找到对应值。`,
    suggestion: found ? undefined : "请确认首页 Metadata 已输出对应验证码，并部署最新代码。",
    fixHref: "/admin/seo/search-engines"
  });
}

export async function buildSeoLiveChecks(): Promise<SeoLiveChecksResult> {
  await requireSuperAdmin("/admin/seo");

  const [seoSettings, searchSettings, googleSettings, cookieSettings, policyPages] = await Promise.all([
    getSeoSettings(),
    getSearchEngineSubmissionSettings(),
    getGoogleIntegrationsSettings(),
    getCookieConsentSettings(),
    getPublishedPolicySitemapPages()
  ]);
  const siteUrl = normalizeSiteUrl(seoSettings.siteUrl);

  if (!siteUrl) {
    return summarize([
      liveCheckItem("site-url", "Site URL", "core", "failed", {
        details: "Site URL 缺失、无效，或指向本机/私有网络地址。",
        suggestion: "请先在站点 SEO 设置中配置公开的 HTTP/HTTPS 站点 URL。",
        fixHref: "/admin/seo/settings"
      })
    ], "");
  }

  const sitemapUrl = `${siteUrl}/sitemap.xml`;
  const robotsUrl = `${siteUrl}/robots.txt`;
  const homepageUrl = `${siteUrl}/`;
  const indexNowUrl = searchSettings.indexNow.enabled && searchSettings.indexNow.key ? `${siteUrl}/${searchSettings.indexNow.key}.txt` : "";
  const publishedPolicyKeys = new Set(policyPages.map((page) => page.key));
  const privacyUrl = publishedPolicyKeys.has("privacy-policy")
    ? policyUrl(cookieSettings.privacyPolicyUrl, "/privacy-policy", siteUrl)
    : policyUrl(cookieSettings.privacyPolicyUrl, "", siteUrl);
  const cookieUrl = publishedPolicyKeys.has("cookie-policy")
    ? policyUrl(cookieSettings.cookiePolicyUrl, "/cookie-policy", siteUrl)
    : policyUrl(cookieSettings.cookiePolicyUrl, "", siteUrl);

  const [sitemapResult, robotsResult, indexNowResult, privacyResult, cookieResult, homepageResult] = await Promise.all([
    fetchSeoLiveText(sitemapUrl, siteUrl),
    fetchSeoLiveText(robotsUrl, siteUrl),
    indexNowUrl ? fetchSeoLiveText(indexNowUrl, siteUrl) : Promise.resolve(null),
    privacyUrl ? fetchSeoLiveText(privacyUrl, siteUrl) : Promise.resolve(null),
    cookieUrl ? fetchSeoLiveText(cookieUrl, siteUrl) : Promise.resolve(null),
    fetchSeoLiveText(homepageUrl, siteUrl)
  ]);

  const homepageAvailable = homepageResult.ok;
  const items: SeoLiveCheckItem[] = [
    checkHomepage(homepageResult),
    checkSitemap(sitemapResult),
    checkRobots(robotsResult, siteUrl, seoSettings.indexingEnabled),
    homepageAvailable ? checkCanonical(homepageResult, siteUrl) : skippedHomepageCheck("homepage-canonical", "首页 Canonical", "homepage", "/admin/seo/settings"),
    homepageAvailable ? checkHreflang(homepageResult, siteUrl) : skippedHomepageCheck("homepage-hreflang", "首页 Hreflang", "homepage", "/admin/seo/settings"),
    homepageAvailable ? checkVerification(homepageResult, "google-verification", "Google 验证 Meta", "google-site-verification", googleSettings.searchConsole.verificationCode) : skippedHomepageCheck("google-verification", "Google 验证 Meta", "search", "/admin/seo/search-engines"),
    homepageAvailable ? checkVerification(homepageResult, "bing-verification", "Bing 验证 Meta", "msvalidate.01", searchSettings.verification.bing) : skippedHomepageCheck("bing-verification", "Bing 验证 Meta", "search", "/admin/seo/search-engines"),
    homepageAvailable ? checkVerification(homepageResult, "yandex-verification", "Yandex 验证 Meta", "yandex-verification", searchSettings.verification.yandex) : skippedHomepageCheck("yandex-verification", "Yandex 验证 Meta", "search", "/admin/seo/search-engines"),
    homepageAvailable ? checkVerification(homepageResult, "baidu-verification", "百度验证 Meta", "baidu-site-verification", searchSettings.verification.baidu) : skippedHomepageCheck("baidu-verification", "百度验证 Meta", "search", "/admin/seo/search-engines"),
    checkIndexNow(indexNowResult, siteUrl, searchSettings.indexNow.enabled, searchSettings.indexNow.key),
    checkPolicyPage("Privacy Policy", "privacy-policy", privacyResult, Boolean(privacyUrl), "/admin/content/legal"),
    checkPolicyPage("Cookie Policy", "cookie-policy", cookieResult, Boolean(cookieUrl), "/admin/content/legal")
  ];

  return summarize(items, siteUrl);
}
