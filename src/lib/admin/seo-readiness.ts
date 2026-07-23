import { routing, type Locale } from "@/i18n/routing";
import type { SeoSettings } from "@/lib/seo/seo-settings";
import type { SearchEngineSubmissionSettings } from "@/lib/seo/search-engine-submission-settings";
import type { CookieConsentSettings } from "@/lib/settings/cookie-consent-settings";
import type { GoogleIntegrationsSettings } from "@/lib/settings/google-integrations-settings";
import type { PolicyPageKey } from "@/lib/content/policies";

export type ReadinessStatus = "passed" | "warning" | "missing";
export type ReadinessGroup = "tracking" | "privacy" | "legal" | "search" | "technical";

export type ReadinessCheck = {
  id: string;
  group: ReadinessGroup;
  title: string;
  description: string;
  status: ReadinessStatus;
  actionLabel?: string;
  actionHref?: string;
  secondaryActionLabel?: string;
  secondaryActionHref?: string;
};

export type SeoReadinessDashboard = {
  passed: number;
  total: number;
  groups: Array<{
    id: ReadinessGroup;
    title: string;
    checks: ReadinessCheck[];
  }>;
};

const groupTitles: Record<ReadinessGroup, string> = {
  tracking: "追踪统计",
  privacy: "隐私与 Cookie",
  legal: "法律页面",
  search: "搜索引擎提交",
  technical: "技术 SEO"
};

function hasText(value: string | undefined | null) {
  return Boolean(value?.trim());
}

type LegalPolicyReadiness = Partial<Record<PolicyPageKey, {
  status: string;
  translations: Partial<Record<Locale, { title: string; content: string }>>;
}>>;

function legalPageAvailable(settings: LegalPolicyReadiness, pageKey: PolicyPageKey) {
  return settings[pageKey]?.status === "published";
}

function missingLegalLocales(settings: LegalPolicyReadiness, pageKey: PolicyPageKey) {
  const page = settings[pageKey];
  if (!page || page.status !== "published") return [];
  return routing.locales.filter((locale) => !hasText(page.translations[locale]?.title) || !hasText(page.translations[locale]?.content));
}

function formatLocales(locales: Locale[]) {
  return locales.length ? locales.join(", ") : "none";
}

export function buildSeoReadinessDashboard({
  seo,
  google,
  cookie,
  legal,
  search
}: {
  seo: SeoSettings;
  google: GoogleIntegrationsSettings;
  cookie: CookieConsentSettings;
  legal: LegalPolicyReadiness;
  search: SearchEngineSubmissionSettings;
}): SeoReadinessDashboard {
  const privacyMissing = missingLegalLocales(legal, "privacy-policy");
  const cookieMissing = missingLegalLocales(legal, "cookie-policy");
  const anySearchVerification = Boolean(
    google.searchConsole.verificationCode ||
    search.verification.bing ||
    search.verification.yandex ||
    search.verification.baidu
  );

  const checks: ReadinessCheck[] = [
    {
      id: "ga4-configured",
      group: "tracking",
      title: "GA4 configured",
      description: google.analytics.enabled
        ? google.analytics.measurementId
          ? `GA4 Measurement ID 已配置：${google.analytics.measurementId}`
          : "GA4 已启用，但 Measurement ID 为空。"
        : "GA4 Tracking 当前关闭；如需访问分析，请配置 Measurement ID 后启用。",
      status: google.analytics.enabled ? (google.analytics.measurementId ? "passed" : "missing") : "warning",
      actionLabel: "Open Google Integrations",
      actionHref: "/admin/seo#google-integrations"
    },
    {
      id: "gsc-verification",
      group: "tracking",
      title: "GSC verification configured",
      description: google.searchConsole.verificationCode
        ? "Google Search Console verification meta 已配置。"
        : "尚未配置 Google Search Console verification content。",
      status: google.searchConsole.verificationCode ? "passed" : "missing",
      actionLabel: "Open Google Integrations",
      actionHref: "/admin/seo#google-integrations"
    },
    {
      id: "admin-visit-tracking",
      group: "tracking",
      title: "Admin visit tracking awareness",
      description: google.analytics.trackAdminVisits
        ? "后台访问当前会计入 GA4，可能影响真实用户数据。"
        : "后台访问默认排除，不会计入 GA4。",
      status: google.analytics.trackAdminVisits ? "warning" : "passed",
      actionLabel: "Open Google Integrations",
      actionHref: "/admin/seo#google-integrations"
    },
    {
      id: "cookie-consent-enabled",
      group: "privacy",
      title: "Cookie Consent enabled",
      description: cookie.enabled ? "前台 Cookie Consent 已启用。" : "Cookie Consent 当前关闭。",
      status: cookie.enabled ? "passed" : "warning",
      actionLabel: "Open Cookie Consent",
      actionHref: "/admin/content/legal/cookie-consent"
    },
    {
      id: "analytics-consent-controls-ga4",
      group: "privacy",
      title: "Analytics consent controls GA4",
      description: !google.analytics.enabled
        ? "GA4 未启用，因此无需等待 Analytics consent。"
        : cookie.enabled && cookie.categories.analytics.enabled
          ? "Cookie Consent 启用且 Analytics 分类可用，GA4 可按 consent 控制加载。"
          : "GA4 已启用，但 Cookie Consent 或 Analytics 分类未启用。",
      status: !google.analytics.enabled || (cookie.enabled && cookie.categories.analytics.enabled) ? "passed" : "warning",
      actionLabel: "Open Cookie Consent",
      actionHref: "/admin/content/legal/cookie-consent"
    },
    {
      id: "privacy-policy-link",
      group: "privacy",
      title: "Privacy Policy link available",
      description: cookie.privacyPolicyUrl
        ? "Cookie Banner 已配置自定义 Privacy Policy URL。"
        : legalPageAvailable(legal, "privacy-policy")
          ? "可使用站内 Privacy Policy 页面作为隐私链接。"
          : "缺少 Privacy Policy URL，且站内 Privacy Policy 未启用。",
      status: cookie.privacyPolicyUrl || legalPageAvailable(legal, "privacy-policy") ? "passed" : "missing",
      actionLabel: "Open Cookie Consent",
      actionHref: "/admin/content/legal/cookie-consent",
      secondaryActionLabel: "Open Legal Pages",
      secondaryActionHref: "/admin/content/legal"
    },
    {
      id: "cookie-policy-link",
      group: "privacy",
      title: "Cookie Policy link available",
      description: cookie.cookiePolicyUrl
        ? "Cookie Banner 已配置自定义 Cookie Policy URL。"
        : legalPageAvailable(legal, "cookie-policy")
          ? "可使用站内 Cookie Policy 页面作为 Cookie 链接。"
          : "缺少 Cookie Policy URL，且站内 Cookie Policy 未启用。",
      status: cookie.cookiePolicyUrl || legalPageAvailable(legal, "cookie-policy") ? "passed" : "missing",
      actionLabel: "Open Cookie Consent",
      actionHref: "/admin/content/legal/cookie-consent",
      secondaryActionLabel: "Open Legal Pages",
      secondaryActionHref: "/admin/content/legal"
    },
    {
      id: "legal-pages-enabled",
      group: "legal",
      title: "Legal Pages enabled",
      description: legalPageAvailable(legal, "privacy-policy") && legalPageAvailable(legal, "cookie-policy") ? "核心法律页面已发布。" : "核心法律页面尚未全部发布。",
      status: legalPageAvailable(legal, "privacy-policy") && legalPageAvailable(legal, "cookie-policy") ? "passed" : "warning",
      actionLabel: "Open Legal Pages",
      actionHref: "/admin/content/legal"
    },
    {
      id: "privacy-policy-enabled",
      group: "legal",
      title: "Privacy Policy enabled",
      description: legalPageAvailable(legal, "privacy-policy") ? "Privacy Policy 页面已发布。" : "Privacy Policy 页面未发布。",
      status: legalPageAvailable(legal, "privacy-policy") ? "passed" : "warning",
      actionLabel: "Open Legal Pages",
      actionHref: "/admin/content/legal",
      secondaryActionLabel: "View Privacy Policy",
      secondaryActionHref: "/privacy-policy"
    },
    {
      id: "cookie-policy-enabled",
      group: "legal",
      title: "Cookie Policy enabled",
      description: legalPageAvailable(legal, "cookie-policy") ? "Cookie Policy 页面已发布。" : "Cookie Policy 页面未发布。",
      status: legalPageAvailable(legal, "cookie-policy") ? "passed" : "warning",
      actionLabel: "Open Legal Pages",
      actionHref: "/admin/content/legal",
      secondaryActionLabel: "View Cookie Policy",
      secondaryActionHref: "/cookie-policy"
    },
    {
      id: "legal-content-completeness",
      group: "legal",
      title: "Legal content completeness",
      description: privacyMissing.length || cookieMissing.length
        ? [
          privacyMissing.length ? `Missing Privacy Policy content: ${formatLocales(privacyMissing)}` : "",
          cookieMissing.length ? `Missing Cookie Policy content: ${formatLocales(cookieMissing)}` : ""
        ].filter(Boolean).join("；")
        : "已启用法律页面的 6 种语言 title/content 均有内容。",
      status: privacyMissing.length || cookieMissing.length ? "warning" : "passed",
      actionLabel: "Open Legal Pages",
      actionHref: "/admin/content/legal"
    },
    {
      id: "indexnow-enabled",
      group: "search",
      title: "IndexNow enabled",
      description: search.indexNow.enabled ? "IndexNow 已启用。" : "IndexNow 当前关闭。",
      status: search.indexNow.enabled ? "passed" : "warning",
      actionLabel: "Open Search Engines",
      actionHref: "/admin/seo/search-engines"
    },
    {
      id: "indexnow-key-configured",
      group: "search",
      title: "IndexNow key configured",
      description: search.indexNow.key ? "IndexNow key 已配置。" : "IndexNow key 为空。",
      status: search.indexNow.key ? "passed" : search.indexNow.enabled ? "missing" : "warning",
      actionLabel: "Open Search Engines",
      actionHref: "/admin/seo/search-engines"
    },
    {
      id: "indexnow-key-file-guidance",
      group: "search",
      title: "IndexNow key file guidance",
      description: search.indexNow.key
        ? "请从 Search Engines 页面或 key file URL 确认搜索引擎可访问该 key file。"
        : "生成 IndexNow key 后，可通过 key file URL 进行验证。",
      status: search.indexNow.key ? "warning" : "warning",
      actionLabel: "Open Search Engines",
      actionHref: "/admin/seo/search-engines",
      secondaryActionLabel: search.indexNow.key ? "View key file" : undefined,
      secondaryActionHref: search.indexNow.key ? `/${search.indexNow.key}.txt` : undefined
    },
    {
      id: "search-engine-verification",
      group: "search",
      title: "Search engine verification meta",
      description: anySearchVerification
        ? "至少一个搜索引擎 verification meta 已配置。"
        : "Google / Bing / Yandex / Baidu verification 均未配置。",
      status: anySearchVerification ? "passed" : "warning",
      actionLabel: "Open Search Engines",
      actionHref: "/admin/seo/search-engines",
      secondaryActionLabel: "Open Google Integrations",
      secondaryActionHref: "/admin/seo#google-integrations"
    },
    {
      id: "sitemap-available",
      group: "technical",
      title: "Sitemap route",
      description: seo.sitemap.enabled ? "Sitemap route is available at /sitemap.xml." : "Sitemap 设置当前关闭；路由仍存在，但不建议上线关闭。",
      status: seo.sitemap.enabled ? "passed" : "warning",
      actionLabel: "Open sitemap",
      actionHref: "/sitemap.xml"
    },
    {
      id: "robots-available",
      group: "technical",
      title: "robots.txt route",
      description: seo.robots.enabled ? "Robots route is available at /robots.txt." : "robots.txt 设置当前关闭；请确认上线策略。",
      status: seo.robots.enabled ? "passed" : "warning",
      actionLabel: "Open robots.txt",
      actionHref: "/robots.txt"
    },
    {
      id: "multilingual-seo-basics",
      group: "technical",
      title: "Multilingual SEO basics",
      description: "Blog and legal pages use localized routes with canonical / hreflang support where configured.",
      status: "passed",
      actionLabel: "Open sitemap",
      actionHref: "/sitemap.xml"
    }
  ];

  return {
    passed: checks.filter((check) => check.status === "passed").length,
    total: checks.length,
    groups: (Object.keys(groupTitles) as ReadinessGroup[]).map((id) => ({
      id,
      title: groupTitles[id],
      checks: checks.filter((check) => check.group === id)
    }))
  };
}
