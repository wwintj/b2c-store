import {
  filterSeoChecksByModule,
  isCriticalSeoCheck,
  type SeoAdminModuleFilter
} from "@/lib/admin/seo-check-classification";
import type { SeoCheckItem, SeoCheckSeverity, SeoEntityIssue } from "@/lib/admin/seo-checker";

export type SeoCheckView = "overview" | "site" | "live";
export type SeoCheckStatusFilter = "actionable" | SeoCheckSeverity | "all";

type SeoOverviewReport = {
  score: number;
  errorCount: number;
  warningCount: number;
  checks: SeoCheckItem[];
  productIssues: SeoEntityIssue[];
  blogIssues: SeoEntityIssue[];
};

type SeoOverviewMediaSummary = {
  totalImages: number;
  issueCounts: Record<string, number>;
  statusCounts: { poor: number; needs_attention: number; good: number };
};

export type SeoOverviewActionItem = {
  id: string;
  status: "error" | "warning" | "info";
  title: string;
  description: string;
  href: string;
  label: string;
  externalHref?: string;
};

export function normalizeSeoCheckView(value?: string): SeoCheckView {
  return value === "site" || value === "live" || value === "overview" ? value : "overview";
}

export function normalizeSeoCheckStatus(value?: string): SeoCheckStatusFilter {
  return value === "error" || value === "warning" || value === "pass" || value === "info" || value === "all"
    ? value
    : "actionable";
}

export function buildSeoSiteCheckHref(status: SeoCheckStatusFilter, module: SeoAdminModuleFilter) {
  const params = new URLSearchParams({ view: "site", module, status });
  return `/admin/seo/check?${params.toString()}`;
}

export function filterSeoSiteChecks(
  items: SeoCheckItem[],
  status: SeoCheckStatusFilter,
  module: SeoAdminModuleFilter
) {
  return filterSeoChecksByModule(items, module).filter((item) => {
    if (status === "all") return true;
    if (status === "actionable") return item.severity === "error" || item.severity === "warning";
    return item.severity === status;
  });
}

export function buildSeoCheckOverview(report: SeoOverviewReport, media: SeoOverviewMediaSummary) {
  const productNeedsWork = report.productIssues.filter((item) => item.issueCount > 0).length;
  const productCritical = report.productIssues.filter((item) => item.status === "错误").length;
  const blogNeedsWork = report.blogIssues.filter((item) => item.issueCount > 0).length;
  const blogCritical = report.blogIssues.filter((item) => item.status === "错误").length;
  const mediaIssueCount = Object.values(media.issueCounts).reduce((total, count) => total + count, 0);
  const mediaCritical = media.statusCounts.poor;
  const siteCritical = report.checks.filter(isCriticalSeoCheck);
  const urgentItems: SeoOverviewActionItem[] = siteCritical.slice(0, 4).map((item) => ({
    id: `site:${item.id}`,
    status: item.severity === "error" ? "error" : "warning",
    title: item.title,
    description: item.message,
    href: item.fixHref || "/admin/seo/check?view=site",
    label: item.fixLabel || "去处理",
    externalHref: item.href
  }));

  if (productCritical > 0) {
    urgentItems.push({
      id: "products",
      status: "error",
      title: `${productCritical} 个产品存在必须优先完善的问题`,
      description: "严重问题来自现有产品 SEO 检查规则，建议进入产品管理逐项处理。",
      href: "/admin/products",
      label: "查看产品"
    });
  }
  if (blogCritical > 0) {
    urgentItems.push({
      id: "blog",
      status: "error",
      title: `${blogCritical} 篇 Blog 存在必须优先完善的问题`,
      description: "严重问题来自现有 Blog SEO 检查规则，建议进入文章管理逐项处理。",
      href: "/admin/blog/posts",
      label: "管理 Blog"
    });
  }
  if (mediaCritical > 0) {
    urgentItems.push({
      id: "media",
      status: "warning",
      title: `${mediaCritical} 张图片处于媒体 SEO 高风险状态`,
      description: "高风险数量直接复用媒体 SEO Audit 的 poor 状态，不额外定义严重性规则。",
      href: "/admin/media/seo-audit",
      label: "修复媒体 SEO"
    });
  }

  const nextSteps: SeoOverviewActionItem[] = [];
  if (siteCritical.length > 0) {
    nextSteps.push({
      id: "site-critical",
      status: "error",
      title: "修复站点严重问题",
      description: `当前有 ${siteCritical.length} 项站点问题需要优先处理。`,
      href: "/admin/seo/check?view=site",
      label: "查看站点检查"
    });
  }
  nextSteps.push({
    id: "live",
    status: "info",
    title: "运行线上站点验证",
    description: "手动确认部署后的 Sitemap、Robots、Canonical、Hreflang 和验证信息。",
    href: "/admin/seo/check?view=live",
    label: "进入线上验证"
  });
  if (productNeedsWork > 0) {
    nextSteps.push({
      id: "product-work",
      status: "warning",
      title: "完善产品 SEO",
      description: `${productNeedsWork} 个公开产品仍有待完善项。`,
      href: "/admin/products",
      label: "管理产品"
    });
  }
  if (blogNeedsWork > 0) {
    nextSteps.push({
      id: "blog-work",
      status: "warning",
      title: "完善 Blog SEO",
      description: `${blogNeedsWork} 篇已发布文章仍有待完善项。`,
      href: "/admin/blog/posts",
      label: "管理 Blog"
    });
  }
  if (mediaIssueCount > 0) {
    nextSteps.push({
      id: "media-work",
      status: "warning",
      title: "修复媒体 SEO",
      description: `媒体审计当前记录到 ${mediaIssueCount} 项问题。`,
      href: "/admin/media/seo-audit",
      label: "查看媒体审计"
    });
  }

  return {
    site: { score: report.score, errors: report.errorCount, warnings: report.warningCount },
    products: { total: report.productIssues.length, needsWork: productNeedsWork, critical: productCritical },
    blog: { total: report.blogIssues.length, needsWork: blogNeedsWork, critical: blogCritical },
    media: { total: media.totalImages, issueCount: mediaIssueCount, critical: mediaCritical },
    contentNeedsWork: productNeedsWork + blogNeedsWork + mediaIssueCount,
    urgentItems,
    nextSteps: nextSteps.slice(0, 4)
  };
}
