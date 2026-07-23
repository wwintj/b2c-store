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
    legacyAiPage,
    aiContentPage,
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
    liveFetch,
    checkWorkspace,
    checkTabs
  ] = await Promise.all([
    source("src/app/admin/seo/page.tsx"),
    source("src/app/admin/seo/settings/page.tsx"),
    source("src/app/admin/seo/check/page.tsx"),
    source("src/app/admin/seo/search-engines/page.tsx"),
    source("src/app/admin/seo/url-lifecycle/page.tsx"),
    source("src/app/admin/seo/ai-localization/page.tsx"),
    source("src/app/admin/settings/ai-content/page.tsx"),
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
    source("src/lib/admin/seo-live-fetch.ts"),
    source("src/lib/admin/seo-check-workspace.ts"),
    source("src/components/admin/seo-check-workspace-tabs.tsx")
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
  assert.equal(adminNav.find((section) => section.id === "content")?.items.some((item) => item.href === "/admin/seo/ai-localization"), false);
  assert.equal(adminNav.find((section) => section.id === "site-config")?.items.some((item) => item.href === "/admin/settings/ai-content"), true);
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
  assert(settingsPage.includes("HomepageSeoSettingsForm"));
  assert(settingsPage.includes("FaqSeoSettingsForm"));
  assert(settingsPage.includes('title="站点 SEO 设置"'));
  assert(settingsPage.includes("管理站点元数据、结构化数据、Sitemap、Robots、Noindex 和高级抓取规则。"));
  assert(settingsPage.includes("ProductStructuredDataSettingsForm"));
  assert(settingsPage.includes("SeoSitemapSettingsForm"));
  assert(settingsPage.includes("SeoCrawlSettingsForm"));
  assert(settingsPage.includes("<details className="), "advanced crawl settings must be collapsed by default");
  assert(!settingsPage.includes("<details open"), "advanced crawl settings must not be open by default");
  assert(seoForms.includes("saveSeoCoreSettings"));
  assert(seoForms.includes("saveHomepageSeoSettings"));
  assert(seoForms.includes("saveFaqSeoSettings"));
  assert(seoForms.includes("saveSeoSitemapSettings"));
  assert(seoForms.includes("saveSeoCrawlSettings"));
  assert(googleForms.includes("saveProductStructuredDataSettings"));

  for (const action of ["saveSeoCoreSettings", "saveHomepageSeoSettings", "saveFaqSeoSettings", "saveSeoSitemapSettings", "saveSeoCrawlSettings"]) {
    assert(seoActions.includes(`export async function ${action}`), `${action} must exist`);
  }
  assert(seoActions.match(/const current = await getSeoSettings\(\)/g)?.length === 6, "split SEO actions and legacy compatibility action must merge current settings");
  assert(seoActions.includes("mergeFaqSeoSettings(current, locales)"), "FAQ SEO save must merge only the FAQ section");
  for (const action of ["saveSearchConsoleSettings", "saveAnalyticsSettings", "saveProductStructuredDataSettings"]) {
    assert(googleActions.includes(`export async function ${action}`), `${action} must exist`);
  }
  assert(googleActions.match(/const current = await getGoogleIntegrationsSettings\(\)/g)?.length === 3, "each split Google action must merge current settings");

  assert(searchPage.includes("SearchConsoleSettingsForm"));
  assert(searchPage.includes("SearchEngineSubmissionForm"));
  assert(analyticsPage.includes("AnalyticsSettingsForm"));
  const overviewWorkspace = checkPage.slice(checkPage.indexOf("async function OverviewWorkspace"), checkPage.indexOf("async function SiteWorkspace"));
  const siteWorkspace = checkPage.slice(checkPage.indexOf("async function SiteWorkspace"), checkPage.indexOf("function LiveWorkspace"));
  const liveWorkspace = checkPage.slice(checkPage.indexOf("function LiveWorkspace"), checkPage.indexOf("export default async function AdminSeoCheckPage"));
  assert(checkTabs.includes("检查概览"));
  assert(checkTabs.includes("站点检查"));
  assert(checkTabs.includes("线上验证"));
  assert(checkTabs.includes('aria-current={item.id === view ? "page" : undefined}'));
  for (const view of ["overview", "site", "live"]) assert(checkTabs.includes(`view=${view}`));
  assert(checkWorkspace.includes('return value === "site" || value === "live" || value === "overview" ? value : "overview"'));
  assert(overviewWorkspace.includes("runSeoHealthCheck()"));
  assert(overviewWorkspace.includes("getMediaSeoAuditData"));
  assert(!overviewWorkspace.includes("buildSeoLiveChecks"));
  assert(siteWorkspace.includes("runSeoHealthCheck()"));
  assert(!siteWorkspace.includes("getMediaSeoAuditData"));
  assert(!siteWorkspace.includes("buildSeoLiveChecks"));
  assert(!liveWorkspace.includes("runSeoHealthCheck"));
  assert(!liveWorkspace.includes("getMediaSeoAuditData"));
  assert(!liveWorkspace.includes("buildSeoLiveChecks"));
  assert(liveWorkspace.includes("SeoLiveChecksPanel"));
  assert(checkPage.includes('if (view === "live") return <LiveWorkspace />'));
  assert(checkPage.includes('if (view === "site") return <SiteWorkspace query={query} />'));
  assert(checkPage.includes("return <OverviewWorkspace />"));
  assert(overviewWorkspace.indexOf("SEO 检查总览") < overviewWorkspace.indexOf("需要立即处理"));
  assert(overviewWorkspace.indexOf("需要立即处理") < overviewWorkspace.indexOf("SEO 检查范围"));
  assert(overviewWorkspace.indexOf("SEO 检查范围") < overviewWorkspace.indexOf("建议下一步"));
  assert(overviewWorkspace.indexOf("建议下一步") < overviewWorkspace.indexOf("检查范围说明"));
  assert(overviewWorkspace.includes("站点 SEO 分数"));
  assert(!overviewWorkspace.includes("综合 SEO 分数"));
  assert(!overviewWorkspace.includes("全站 SEO 分数"));
  for (const range of ["站点 SEO", "产品 SEO", "Blog SEO", "媒体 SEO"]) assert(overviewWorkspace.includes(range));
  assert(siteWorkspace.includes("站点 SEO 分数"));
  assert(siteWorkspace.includes("立即处理"));
  assert(siteWorkspace.includes("其他待处理"));
  assert(siteWorkspace.includes("检查模块"));
  assert(siteWorkspace.includes("查看范围"));
  assert(siteWorkspace.includes("技术信息"));
  assert(!siteWorkspace.includes("产品 SEO"));
  assert(!siteWorkspace.includes("Blog SEO"));
  assert(!siteWorkspace.includes("媒体 SEO"));
  assert(!siteWorkspace.includes("内容 SEO 摘要"));
  assert(!siteWorkspace.includes("站点统计"));
  assert(siteWorkspace.includes("hasExplicitFilters"));
  assert(siteWorkspace.includes("defaultActionable.critical"));
  assert(siteWorkspace.includes("defaultActionable.other"));
  assert(checkWorkspace.includes("filterSeoSiteChecks"));
  assert(checkWorkspace.includes("URLSearchParams({ view: \"site\", module, status })"));
  for (const status of ["actionable", "error", "warning", "info", "pass", "all"]) {
    assert(checkPage.includes(`value: "${status}"`));
  }
  assert(checkPage.includes("splitActionableSeoChecks"));
  assert(checkPage.includes("item.fixHref"));
  assert(!checkPage.includes("<table"), "SEO check must use compact entity summaries instead of full tables");
  assert(livePanel.includes("onClick={() =>"), "live checks must remain button-triggered");
  assert(livePanel.includes("尚未运行线上验证。"));
  assert(livePanel.indexOf("本次检查状态") < livePanel.indexOf("需要处理"));
  assert(livePanel.indexOf("需要处理") < livePanel.indexOf("已通过与已跳过"));
  assert(livePanel.indexOf("failedItems.length") < livePanel.indexOf("warningItems.length"));
  assert(livePanel.includes("<details"));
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
  assert(legacyAiPage.includes('redirect("/admin/settings/ai-content")'));
  assert(!legacyAiPage.includes("AiLocalizationSettingsForm"));
  assert(aiContentPage.includes('title="AI 内容生成设置"'));
  assert(searchForm.includes("手动 URL 提交"));
  assert(searchForm.includes("不会在页面加载时自动提交"));
  assert(searchForm.includes("AdminToast"));
  assert(analyticsPage.includes("此设置与 SEO 健康评分相互独立"));

  assert(!seoChecker.includes('title: "產品"'));
  assert(!seoChecker.includes('description: "瀏覽產品目錄。"'));
  assert(!seoChecker.includes('description: "閱讀文章與更新內容。"'));
  assert(seoChecker.includes('title: "固定页面 Metadata"'));
  assert(seoChecker.includes("resolveHomepageSeo"));
  assert(seoChecker.includes("homepage-title:${locale}"));
  assert(seoChecker.includes("homepage-description:${locale}"));
  assert(seoChecker.includes("homepage-og-image:${locale}"));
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
