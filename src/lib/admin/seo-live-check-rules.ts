import { buildLocalizedPath, getDefaultLocale, getSupportedLocales } from "@/lib/seo/alternate-languages";

export type SeoLiveCheckStatus = "passed" | "warning" | "failed" | "skipped";
export type SeoLiveCheckGroup = "core" | "homepage" | "search" | "compliance";

export type SeoLiveCheckItem = {
  id: string;
  label: string;
  group: SeoLiveCheckGroup;
  status: SeoLiveCheckStatus;
  url?: string;
  href?: string;
  httpStatus?: number;
  details?: string;
  suggestion?: string;
  durationMs?: number;
  fixHref?: string;
  fixLabel?: string;
};

export type FetchTextResult = {
  ok: boolean;
  url: string;
  requestedUrl?: string;
  status?: number;
  text?: string;
  error?: string;
  durationMs: number;
};

type RobotsRule = { directive: "allow" | "disallow"; value: string };

export function liveCheckItem(
  id: string,
  label: string,
  group: SeoLiveCheckGroup,
  status: SeoLiveCheckStatus,
  overrides: Omit<SeoLiveCheckItem, "id" | "label" | "group" | "status"> = {}
): SeoLiveCheckItem {
  return { id, label, group, status, ...overrides };
}

function attrValue(tag: string, attr: string) {
  const match = tag.match(new RegExp(`\\b${attr}\\s*=\\s*["']([^"']+)["']`, "i"));
  return match?.[1]?.trim() || "";
}

function linkTags(html: string) {
  return html.match(/<link\b[^>]*>/gi) || [];
}

function normalizedHomepageUrl(value: string) {
  const url = new URL(value);
  url.pathname = url.pathname.replace(/\/+$/, "") || "/";
  return url;
}

export function isSameOriginUrl(value: string, siteUrl: string) {
  try {
    return new URL(value).origin === new URL(siteUrl).origin;
  } catch {
    return false;
  }
}

export function checkHomepage(result: FetchTextResult): SeoLiveCheckItem {
  if (!result.ok) {
    return liveCheckItem("homepage-access", "首页可访问性", "core", "failed", {
      url: result.url,
      httpStatus: result.status,
      durationMs: result.durationMs,
      details: result.error || `首页返回 HTTP ${result.status ?? "未知"}。`,
      suggestion: "请先确认 Site URL、部署状态和首页路由可正常访问。",
      fixHref: "/admin/seo/settings"
    });
  }

  return liveCheckItem("homepage-access", "首页可访问性", "core", "passed", {
    url: result.url,
    httpStatus: result.status,
    durationMs: result.durationMs,
    details: `首页访问正常，最终 URL：${result.url}`,
    fixHref: "/admin/seo/settings"
  });
}

export function skippedHomepageCheck(id: string, label: string, group: SeoLiveCheckGroup, fixHref: string) {
  return liveCheckItem(id, label, group, "skipped", {
    details: "首页无法访问，无法继续验证该项目。",
    fixHref
  });
}

export function checkCanonical(result: FetchTextResult, siteUrl: string): SeoLiveCheckItem {
  const canonicalTags = linkTags(result.text || "").filter((tag) => (
    attrValue(tag, "rel").toLowerCase().split(/\s+/).includes("canonical")
  ));
  const href = canonicalTags.length === 1 ? attrValue(canonicalTags[0], "href") : "";
  let problem = "";

  if (!canonicalTags.length) problem = "首页缺少 Canonical。";
  else if (canonicalTags.length > 1) problem = `首页存在 ${canonicalTags.length} 个 Canonical。`;
  else {
    try {
      const canonical = normalizedHomepageUrl(href);
      const expected = normalizedHomepageUrl(siteUrl);
      if (canonical.protocol !== "https:") problem = "Canonical 必须使用 HTTPS。";
      else if (canonical.origin !== expected.origin) problem = "Canonical 指向了其他域名。";
      else if (canonical.search || canonical.hash) problem = "Canonical 不得包含 Query 或 Hash。";
      else if (canonical.pathname !== expected.pathname) problem = "Canonical 没有指向站点首页。";
    } catch {
      problem = "Canonical 不是有效的绝对 URL。";
    }
  }

  return liveCheckItem("homepage-canonical", "首页 Canonical", "homepage", problem ? "failed" : "passed", {
    url: result.url,
    httpStatus: result.status,
    durationMs: result.durationMs,
    details: problem || `Canonical 正常：${href}`,
    suggestion: problem ? "请在站点 SEO 设置中确认 Site URL 和 Canonical 生成配置。" : undefined,
    fixHref: "/admin/seo/settings"
  });
}

export function checkHreflang(
  result: FetchTextResult,
  siteUrl: string,
  locales = getSupportedLocales(),
  defaultLocale = getDefaultLocale()
): SeoLiveCheckItem {
  const entries = linkTags(result.text || "").flatMap((tag) => {
    const rel = attrValue(tag, "rel").toLowerCase().split(/\s+/);
    const hreflang = attrValue(tag, "hreflang").toLowerCase();
    return rel.includes("alternate") && hreflang ? [{ hreflang, href: attrValue(tag, "href") }] : [];
  });
  const expected = locales.map((locale) => locale.toLowerCase());
  const counts = new Map<string, number>();
  for (const entry of entries) counts.set(entry.hreflang, (counts.get(entry.hreflang) ?? 0) + 1);
  const actual = [...counts.keys()].filter((locale) => locale !== "x-default");
  const missing = expected.filter((locale) => !counts.has(locale));
  const duplicates = [...counts.entries()].filter(([, count]) => count > 1).map(([locale]) => locale);
  const unknown = actual.filter((locale) => !expected.includes(locale));
  const hasDefault = counts.has("x-default");
  const invalidUrls: string[] = [];

  for (const entry of entries) {
    try {
      const href = new URL(entry.href);
      const base = new URL(siteUrl);
      if (href.origin !== base.origin || href.search || href.hash) invalidUrls.push(entry.hreflang);
    } catch {
      invalidUrls.push(entry.hreflang);
    }
  }

  const expectedDefault = new URL(buildLocalizedPath("/", defaultLocale), `${siteUrl}/`).toString();
  const actualDefault = entries.find((entry) => entry.hreflang === "x-default")?.href || "";
  let defaultCorrect = false;
  try {
    defaultCorrect = normalizedHomepageUrl(actualDefault).toString() === normalizedHomepageUrl(expectedDefault).toString();
  } catch {
    defaultCorrect = false;
  }

  const failed = duplicates.length > 0 || unknown.length > 0 || invalidUrls.length > 0 || (hasDefault && !defaultCorrect);
  const warning = missing.length > 0 || !hasDefault;
  const status: SeoLiveCheckStatus = failed ? "failed" : warning ? "warning" : "passed";
  const details = [
    `期望语言：${expected.join(", ")}`,
    `实际语言：${actual.join(", ") || "无"}`,
    `缺少语言：${missing.join(", ") || "无"}`,
    `重复语言：${duplicates.join(", ") || "无"}`,
    `未知语言：${unknown.join(", ") || "无"}`,
    `x-default：${hasDefault ? (defaultCorrect ? "正确" : "地址不正确") : "缺少"}`,
    `无效或跨域 URL：${[...new Set(invalidUrls)].join(", ") || "无"}`
  ].join("；");

  return liveCheckItem("homepage-hreflang", "首页 Hreflang", "homepage", status, {
    url: result.url,
    httpStatus: result.status,
    durationMs: result.durationMs,
    details,
    suggestion: status === "passed" ? undefined : "请检查首页 alternates.languages 是否覆盖全部语言及正确的 x-default。",
    fixHref: "/admin/seo/settings"
  });
}

function parseRobotsGroups(text: string) {
  const groups: Array<{ agents: string[]; rules: RobotsRule[] }> = [];
  let agents: string[] = [];
  let rules: RobotsRule[] = [];

  const flush = () => {
    if (agents.length) groups.push({ agents, rules });
    agents = [];
    rules = [];
  };

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/\s*#.*$/, "").trim();
    if (!line) continue;
    const match = line.match(/^([^:]+):\s*(.*)$/);
    if (!match) continue;
    const directive = match[1].trim().toLowerCase();
    const value = match[2].trim();
    if (directive === "user-agent") {
      if (rules.length) flush();
      agents.push(value.toLowerCase());
    } else if ((directive === "allow" || directive === "disallow") && agents.length) {
      if (directive === "allow" || value) rules.push({ directive, value });
    }
  }
  flush();
  return groups;
}

function ruleMatches(path: string, rule: string) {
  if (!rule) return false;
  const escaped = rule.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\$$/, "$");
  return new RegExp(`^${escaped}`, "i").test(path);
}

function isBlocked(path: string, rules: RobotsRule[]) {
  const matches = rules.filter((rule) => ruleMatches(path, rule.value));
  if (!matches.length) return false;
  matches.sort((left, right) => right.value.length - left.value.length);
  return matches[0].directive === "disallow";
}

export function checkRobots(
  result: FetchTextResult,
  siteUrl: string,
  indexingEnabled: boolean,
  locales = getSupportedLocales()
): SeoLiveCheckItem {
  if (!result.ok) {
    return liveCheckItem("robots", "robots.txt", "core", "failed", {
      url: result.url,
      httpStatus: result.status,
      durationMs: result.durationMs,
      details: result.error || `robots.txt 返回 HTTP ${result.status ?? "未知"}。`,
      suggestion: "请确认 /robots.txt 路由可公开访问。",
      fixHref: "/admin/seo/settings"
    });
  }

  const groups = parseRobotsGroups(result.text || "");
  const wildcardRules = groups.filter((group) => group.agents.includes("*")).flatMap((group) => group.rules);
  const sitemapMatch = (result.text || "").match(/(^|\n)\s*sitemap\s*:\s*(\S+)/i);
  const expectedSitemap = `${siteUrl}/sitemap.xml`;
  const sitemapValid = sitemapMatch?.[2]?.replace(/\/+$/, "") === expectedSitemap;
  const blocksAll = isBlocked("/anything", wildcardRules);
  const privatePaths = ["/admin/", "/account/", "/checkout/", "/api/"];
  const missingPrivate = privatePaths.filter((path) => !isBlocked(path, wildcardRules));
  const publicPaths = [
    "/products",
    "/blog",
    ...locales.flatMap((locale) => [`/${locale}/products`, `/${locale}/blog`])
  ];
  const blockedPublic = publicPaths.filter((path) => isBlocked(path, wildcardRules));
  const unexpectedlyBlockedPublic = blocksAll && !indexingEnabled ? [] : blockedPublic;

  let status: SeoLiveCheckStatus = "passed";
  if ((blocksAll && indexingEnabled) || unexpectedlyBlockedPublic.length) status = "failed";
  else if (blocksAll || !wildcardRules.length || !sitemapValid || missingPrivate.length) status = "warning";

  const details = [
    `User-agent: *：${wildcardRules.length ? "存在" : "缺少"}`,
    `Sitemap 声明：${sitemapValid ? "正确" : "缺失或地址不正确"}`,
    `全站禁止抓取：${blocksAll ? (indexingEnabled ? "意外启用" : "与后台关闭收录一致") : "否"}`,
    `未禁止的私密路径：${missingPrivate.join(", ") || "无"}`,
    `被误封的公开路径：${blockedPublic.join(", ") || "无"}`
  ].join("；");

  return liveCheckItem("robots", "robots.txt", "core", status, {
    url: result.url,
    httpStatus: result.status,
    durationMs: result.durationMs,
    details,
    suggestion: status === "passed" ? undefined : "请在站点 SEO 设置中修正 Robots 规则。",
    fixHref: "/admin/seo/settings"
  });
}
