import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { adminNav } from "../src/lib/admin/admin-navigation";

async function source(path: string) {
  return readFile(path, "utf8");
}

async function run() {
  const [
    overview,
    settingsPage,
    checkPage,
    searchPage,
    urlPage,
    aiPage,
    analyticsPage,
    subnav,
    seoForms,
    googleForms,
    seoActions,
    googleActions,
    livePanel,
    searchForm,
    seoChecker,
    classification,
    liveChecks,
    liveRules,
    liveFetch
  ] = await Promise.all([
    source("src/app/admin/seo/page.tsx"),
    source("src/app/admin/seo/settings/page.tsx"),
    source("src/app/admin/seo/check/page.tsx"),
    source("src/app/admin/seo/search-engines/page.tsx"),
    source("src/app/admin/seo/url-lifecycle/page.tsx"),
    source("src/app/admin/seo/ai-localization/page.tsx"),
    source("src/app/admin/settings/analytics/page.tsx"),
    source("src/components/admin/seo-subnav.tsx"),
    source("src/components/admin/seo-settings-sections.tsx"),
    source("src/components/admin/google-integration-section-forms.tsx"),
    source("src/lib/seo/seo-settings-actions.ts"),
    source("src/lib/settings/google-integrations-settings-actions.ts"),
    source("src/components/admin/seo-live-checks-panel.tsx"),
    source("src/components/admin/search-engine-submission-form.tsx"),
    source("src/lib/admin/seo-checker.ts"),
    source("src/lib/admin/seo-check-classification.ts"),
    source("src/lib/admin/seo-live-checks.ts"),
    source("src/lib/admin/seo-live-check-rules.ts"),
    source("src/lib/admin/seo-live-fetch.ts")
  ]);

  const seoItems = adminNav.find((section) => section.id === "seo")?.items ?? [];
  const expectedNavigation = [
    ["/admin/seo", "SEO 概览"],
    ["/admin/seo/check", "SEO 综合检查"],
    ["/admin/seo/settings", "站点 SEO 设置"],
    ["/admin/seo/search-engines", "搜索引擎"],
    ["/admin/seo/url-lifecycle", "URL 管理"]
  ];
  assert.deepEqual(seoItems.map((item) => [item.href, item.label]), expectedNavigation);
  assert.equal(seoItems.length, 5);
  assert.equal(seoItems.some((item) => item.label === "基础 SEO 设置"), false);
  assert.equal(adminNav.find((section) => section.id === "content")?.items.some((item) => item.href === "/admin/seo/ai-localization"), true);
  assert.equal(adminNav.find((section) => section.id === "site-config")?.items.some((item) => item.href === "/admin/settings/analytics"), true);

  for (const label of ["SEO 概览", "SEO 综合检查", "站点 SEO 设置", "搜索引擎", "URL 管理"]) {
    assert(subnav.includes(label), `SEO subnav must include ${label}`);
  }
  const subnavPositions = [
    '{ id: "overview", href: "/admin/seo", label: "SEO 概览" }',
    '{ id: "check", href: "/admin/seo/check", label: "SEO 综合检查" }',
    '{ id: "settings", href: "/admin/seo/settings", label: "站点 SEO 设置" }',
    '{ id: "search", href: "/admin/seo/search-engines", label: "搜索引擎" }',
    '{ id: "url", href: "/admin/seo/url-lifecycle", label: "URL 管理" }'
  ].map((item) => subnav.indexOf(item));
  assert(subnavPositions.every((position) => position >= 0));
  assert.deepEqual([...subnavPositions].sort((left, right) => left - right), subnavPositions);
  assert(subnav.includes('aria-current={item.id === active ? "page" : undefined}'));
  assert(!subnav.includes("基础 SEO 设置"));

  assert(overview.includes("runSeoHealthCheck()"), "overview must reuse the existing site health data");
  assert(overview.includes(".slice(0, 5)"), "overview priority list must be limited to five items");
  assert(overview.includes("站点 SEO 分数"));
  assert(overview.includes("不包含产品、Blog 和媒体问题"));
  assert(!overview.includes("SeoSettingsForm"), "overview must not render the legacy settings form");
  assert(!overview.includes("GoogleIntegrationsSettingsForm"), "overview must not render the legacy Google form");
  assert(!overview.includes("SeoLiveChecksPanel"), "overview must not run or render live checks");
  assert(overview.includes("未配置（可选，不影响站点 SEO 分数）"), "missing GA4 must be informational only");

  assert(settingsPage.includes("SeoCoreSettingsForm"));
  assert(settingsPage.includes('title="站点 SEO 设置"'));
  assert(settingsPage.includes("管理站点元数据、结构化数据、Sitemap、Robots、Noindex 和高级抓取规则。"));
  assert(settingsPage.includes("ProductStructuredDataSettingsForm"));
  assert(settingsPage.includes("SeoSitemapSettingsForm"));
  assert(settingsPage.includes("SeoCrawlSettingsForm"));
  assert(settingsPage.includes("<details className="), "advanced crawl settings must be collapsed by default");
  assert(!settingsPage.includes("<details open"), "advanced crawl settings must not be open by default");
  assert(seoForms.includes("saveSeoCoreSettings"));
  assert(seoForms.includes("saveSeoSitemapSettings"));
  assert(seoForms.includes("saveSeoCrawlSettings"));
  assert(googleForms.includes("saveProductStructuredDataSettings"));

  for (const action of ["saveSeoCoreSettings", "saveSeoSitemapSettings", "saveSeoCrawlSettings"]) {
    assert(seoActions.includes(`export async function ${action}`), `${action} must exist`);
  }
  assert(seoActions.match(/const current = await getSeoSettings\(\)/g)?.length === 3, "each split SEO action must merge current settings");
  for (const action of ["saveSearchConsoleSettings", "saveAnalyticsSettings", "saveProductStructuredDataSettings"]) {
    assert(googleActions.includes(`export async function ${action}`), `${action} must exist`);
  }
  assert(googleActions.match(/const current = await getGoogleIntegrationsSettings\(\)/g)?.length === 3, "each split Google action must merge current settings");

  assert(searchPage.includes("SearchConsoleSettingsForm"));
  assert(searchPage.includes("SearchEngineSubmissionForm"));
  assert(analyticsPage.includes("AnalyticsSettingsForm"));
  assert(checkPage.includes('query.view === "live"'));
  assert(checkPage.includes("runSeoHealthCheck()"));
  assert(checkPage.includes("SeoLiveChecksPanel"));
  assert(checkPage.includes('return item.severity === "error" || item.severity === "warning"'), "actionable must be the default site-check filter");
  assert(checkPage.includes("配置与内容检查"));
  assert(checkPage.includes("线上站点验证"));
  assert(checkPage.includes("站点 SEO 分数"));
  assert(checkPage.includes("不包含产品、Blog 和媒体问题"));
  assert(checkPage.indexOf("站点 SEO 状态") < checkPage.indexOf("内容 SEO 摘要"));
  assert(checkPage.indexOf("内容 SEO 摘要") < checkPage.indexOf("状态筛选"));
  assert(checkPage.indexOf("状态筛选") < checkPage.indexOf("立即处理"));
  assert(!checkPage.includes('<h2 className="text-lg font-semibold">优先处理</h2>'));
  for (const status of ["actionable", "error", "warning", "info", "pass", "all"]) {
    assert(checkPage.includes(`value: "${status}"`));
  }
  assert(checkPage.includes("splitActionableSeoChecks"));
  assert(checkPage.includes("item.fixHref"));
  assert(checkPage.includes("进入产品管理"));
  assert(checkPage.includes("进入 Blog 管理"));
  assert(checkPage.includes("进入媒体 SEO 检查"));
  assert(!checkPage.includes("<table"), "SEO check must use compact entity summaries instead of full tables");
  assert(livePanel.includes("onClick={() =>"), "live checks must remain button-triggered");
  assert(livePanel.includes("核心可访问性"));
  assert(livePanel.includes("首页 SEO 输出"));
  assert(livePanel.includes("搜索引擎"));
  assert(livePanel.includes("外部与合规"));
  assert(livePanel.includes("item.fixHref"));
  assert(!overview.includes("runSeoReadinessLiveChecks"));
  assert(overview.includes('href="/admin/seo/settings"'));
  assert(overview.includes("站点 SEO 设置"));
  assert(!overview.includes("基础 SEO 设置"));

  assert(urlPage.includes('title="URL 管理"'));
  assert(urlPage.includes("UrlLifecycleManager"), "URL manager behavior must be preserved");
  assert(aiPage.includes('title="AI 多语言与 SEO 生成"'));
  assert(searchForm.includes("手动 URL 提交"));
  assert(searchForm.includes("不会在页面加载时自动提交"));
  assert(searchForm.includes("AdminToast"));
  assert(analyticsPage.includes("此设置与 SEO 健康评分相互独立"));

  assert(!seoChecker.includes('title: "產品"'));
  assert(!seoChecker.includes('description: "瀏覽產品目錄。"'));
  assert(!seoChecker.includes('description: "閱讀文章與更新內容。"'));
  assert(seoChecker.includes('title: "固定页面 Metadata"'));
  assert(seoChecker.includes("defaults.homeTitle"));
  assert(seoChecker.includes("defaults.description"));
  assert(seoChecker.includes("100 - errorCount * 10 - warningCount * 3"), "site score formula must remain unchanged");
  assert(seoChecker.includes('fixHref: input.fixHref ?? (severity === "pass" ? undefined : defaultFixHref(input.module))'));
  assert(seoChecker.includes("editHref: `/admin/products/${product.id}/edit`"));
  assert(seoChecker.includes("editHref: `/admin/blog/posts/${post.id}/edit`"));
  assert(classification.includes("isCriticalSeoCheck"));
  assert(classification.includes("站点与索引"));
  assert(classification.includes("Canonical 与多语言"));
  assert(liveChecks.includes("checkHomepage(homepageResult)"));
  assert(liveChecks.includes("skippedHomepageCheck"));
  assert(liveChecks.includes("fetchSeoLiveText"));
  assert(liveFetch.includes('redirect: "manual"'));
  assert(!liveFetch.includes('redirect: "follow"'));
  assert(liveFetch.includes("validateTarget(redirectUrl"));
  assert(liveRules.includes("checkCanonical"));
  assert(liveRules.includes("checkHreflang"));
  assert(liveRules.includes("checkRobots"));

  for (const obsolete of ["SEO 設置", "SEO 檢查", "Search Engines", "URL Lifecycle / Redirect Manager"]) {
    assert(!overview.includes(obsolete), `overview must not contain obsolete label ${obsolete}`);
    assert(!checkPage.includes(obsolete), `check page must not contain obsolete label ${obsolete}`);
  }

  console.log("Admin SEO workspace tests passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
