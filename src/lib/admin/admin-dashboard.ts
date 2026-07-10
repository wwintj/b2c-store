import "server-only";

import { getMediaSeoAuditData } from "@/lib/admin/media-seo-audit";
import { getSiteLaunchChecklist, type LaunchChecklistItem, type LaunchChecklistOverallStatus } from "@/lib/admin/site-launch-checklist";
import { prisma } from "@/lib/prisma";
import { getSearchEngineSubmissionSettings } from "@/lib/seo/search-engine-submission-settings";
import { getSeoSettings } from "@/lib/seo/seo-settings";
import { builtInLocales, getLocaleConfig } from "@/lib/site-languages";
import { getCartSettings } from "@/lib/settings/cart-settings";
import { getCurrencySettings } from "@/lib/settings/currency-settings";
import { getGoogleIntegrationsSettings } from "@/lib/settings/google-integrations-settings";
import { getPaymentSettings, toPublicPaymentSettings } from "@/lib/settings/payment-settings";
import { getSiteLanguageSettings } from "@/lib/settings/site-language-settings";
import { getSiteSettings } from "@/lib/settings/site-settings";

export type DashboardStatus = "good" | "warning" | "critical" | "info" | "skipped";

export type DashboardMetric = {
  label: string;
  value: string | number;
  tone?: DashboardStatus;
};

export type DashboardAction = {
  label: string;
  href: string;
};

export type DashboardIssue = {
  label: string;
  status: DashboardStatus;
  href?: string;
};

export type DashboardCard = {
  id: string;
  title: string;
  status: DashboardStatus;
  summary: string;
  description?: string;
  metrics?: DashboardMetric[];
  actions?: DashboardAction[];
  issues?: DashboardIssue[];
};

export type AdminDashboardOverview = {
  launch: {
    status: LaunchChecklistOverallStatus;
    label: string;
    summary: string;
    priorityIssues: Array<LaunchChecklistItem & { groupLabel: string }>;
  };
  cards: DashboardCard[];
};

function dateDaysAgo(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date;
}

function formatDate(value: Date | null | undefined) {
  if (!value) return "暂无";
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(value);
}

function launchStatusLabel(status: LaunchChecklistOverallStatus) {
  if (status === "ready") return "可以上线";
  if (status === "not_ready") return "暂不适合上线";
  return "需要注意";
}

function statusFromLaunch(status: LaunchChecklistOverallStatus): DashboardStatus {
  if (status === "ready") return "good";
  if (status === "not_ready") return "critical";
  return "warning";
}

function dashboardStatusFromIssue(status: LaunchChecklistItem["status"]): DashboardStatus {
  if (status === "failed") return "critical";
  if (status === "warning") return "warning";
  if (status === "skipped") return "skipped";
  return "good";
}

function getPriorityIssues(groups: Awaited<ReturnType<typeof getSiteLaunchChecklist>>["groups"]) {
  const priority = (entry: LaunchChecklistItem) => {
    if (entry.status === "failed" && entry.severity === "blocker") return 1;
    if (entry.status === "failed") return 2;
    if (entry.status === "warning" && entry.severity === "blocker") return 3;
    if (entry.status === "warning") return 4;
    return 99;
  };

  return groups
    .flatMap((group) => group.items.map((entry) => ({ ...entry, groupLabel: group.label })))
    .filter((entry) => priority(entry) < 99)
    .sort((a, b) => priority(a) - priority(b))
    .slice(0, 3);
}

async function getContactCard(): Promise<DashboardCard> {
  try {
    const [total, recent7Days, pending, latest] = await Promise.all([
      prisma.contactMessage.count(),
      prisma.contactMessage.count({ where: { createdAt: { gte: dateDaysAgo(7) } } }),
      prisma.contactMessage.count({ where: { status: { in: ["new", "in_progress"] } } }),
      prisma.contactMessage.findFirst({ select: { createdAt: true }, orderBy: { createdAt: "desc" } })
    ]);

    return {
      id: "contact",
      title: "访客留言 / 询盘",
      status: pending > 0 ? "warning" : total > 0 ? "good" : "info",
      summary: pending > 0 ? `${pending} 条待处理访客留言` : total > 0 ? "访客留言处理状态正常" : "暂无访客留言",
      description: total > 0 ? `最近消息：${formatDate(latest?.createdAt)}` : "访客提交 Contact Us 表单后会显示在这里。",
      metrics: [
        { label: "累计", value: total },
        { label: "最近 7 天", value: recent7Days },
        { label: "待处理", value: pending, tone: pending > 0 ? "warning" : "good" }
      ],
      actions: [
        { label: "查看访客留言", href: "/admin/contact/messages" },
        { label: "通知设置", href: "/admin/notifications" }
      ]
    };
  } catch {
    return {
      id: "contact",
      title: "访客留言 / 询盘",
      status: "skipped",
      summary: "暂时无法读取访客留言",
      description: "可以进入访客留言 / 询盘管理查看完整列表。",
      actions: [{ label: "查看访客留言", href: "/admin/contact/messages" }]
    };
  }
}

async function getBlogCard(): Promise<DashboardCard> {
  try {
    const [total, published, draft, latestPosts] = await Promise.all([
      prisma.blogPost.count(),
      prisma.blogPost.count({ where: { status: "published" } }),
      prisma.blogPost.count({ where: { status: "draft" } }),
      prisma.blogPost.findMany({
        select: { id: true, title: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
        take: 3
      })
    ]);

    return {
      id: "blog",
      title: "Blog 内容",
      status: published > 0 ? "good" : total > 0 ? "warning" : "info",
      summary: published > 0 ? `${published} 篇已发布文章` : total > 0 ? "已有文章，但尚未发布" : "暂无文章",
      description: latestPosts.length
        ? `最近更新：${latestPosts.map((post) => post.title).join("、")}`
        : "可以先创建第一篇文章。",
      metrics: [
        { label: "总数", value: total },
        { label: "Published", value: published, tone: published > 0 ? "good" : "info" },
        { label: "Draft", value: draft, tone: draft > 0 ? "warning" : "info" }
      ],
      issues: latestPosts.map((post) => ({
        label: `${post.title} · ${formatDate(post.updatedAt)}`,
        status: "info",
        href: `/admin/blog/posts/${post.id}/edit`
      })),
      actions: [
        { label: "管理 Blog", href: "/admin/blog/posts" },
        { label: "新建文章", href: "/admin/blog/posts/new" }
      ]
    };
  } catch {
    return {
      id: "blog",
      title: "Blog 内容",
      status: "skipped",
      summary: "暂时无法读取 Blog 摘要",
      description: "可以进入 Blog 管理查看文章状态。",
      actions: [{ label: "管理 Blog", href: "/admin/blog/posts" }]
    };
  }
}

async function getMediaSeoCard(): Promise<DashboardCard> {
  try {
    const data = await getMediaSeoAuditData({ pageSize: "1" });
    const metadataIssues =
      data.summary.issueCounts["missing-alt"] +
      data.summary.issueCounts["missing-title"] +
      data.summary.issueCounts["missing-caption"] +
      data.summary.issueCounts["missing-description"];
    const filenameIssues = data.summary.issueCounts["bad-file-name"];
    const variantIssues =
      data.summary.issueCounts["missing-optimized-variants"] +
      data.summary.issueCounts["incomplete-responsive-variants"] +
      data.summary.issueCounts["missing-webp-variants"];
    const issueCount = metadataIssues + filenameIssues + variantIssues;

    return {
      id: "media-seo",
      title: "媒体 SEO",
      status: data.summary.totalImages === 0 ? "info" : issueCount > 0 ? "warning" : "good",
      summary: data.summary.totalImages === 0 ? "暂无图片媒体" : issueCount > 0 ? `${issueCount} 个媒体 SEO 建议项` : "媒体 SEO 状态良好",
      description: "Dashboard 只读取摘要，不生成图片、不写 metadata。",
      metrics: [
        { label: "图片总数", value: data.summary.totalImages },
        { label: "缺 ALT", value: data.summary.issueCounts["missing-alt"], tone: data.summary.issueCounts["missing-alt"] ? "warning" : "good" },
        { label: "文件名建议优化", value: filenameIssues, tone: filenameIssues ? "warning" : "good" },
        { label: "缺优化图", value: variantIssues, tone: variantIssues ? "warning" : "good" }
      ],
      actions: [
        { label: "查看媒体 SEO 检查", href: "/admin/media/seo-audit" },
        { label: "媒体库", href: "/admin/media" }
      ]
    };
  } catch {
    return {
      id: "media-seo",
      title: "媒体 SEO",
      status: "skipped",
      summary: "暂时无法读取媒体 SEO 摘要",
      description: "可以进入 Media SEO Audit 查看完整结果。",
      actions: [{ label: "查看媒体 SEO 检查", href: "/admin/media/seo-audit" }]
    };
  }
}

async function getStoreCard(): Promise<DashboardCard> {
  try {
    const [totalProducts, activeProducts, cartSettings, paymentSettings, currencySettings] = await Promise.all([
      prisma.product.count({ where: { deletedAt: null } }),
      prisma.product.count({ where: { deletedAt: null, status: "ACTIVE" } }),
      getCartSettings(),
      getPaymentSettings(),
      getCurrencySettings()
    ]);
    const publicPayment = toPublicPaymentSettings(paymentSettings);
    const hasStripe = publicPayment.stripe.enabled && publicPayment.stripe.publishableKey && publicPayment.stripe.hasSecretKey;
    const hasPaypal = publicPayment.paypal.enabled && publicPayment.paypal.clientId && publicPayment.paypal.hasClientSecret;
    const hasManualPayment =
      (publicPayment.alipay.enabled && publicPayment.alipay.mode === "manual_qr" && publicPayment.alipay.qrCodeUrl) ||
      (publicPayment.wechatPay.enabled && publicPayment.wechatPay.mode === "manual_qr" && publicPayment.wechatPay.qrCodeUrl);
    const hasPayment = Boolean(hasStripe || hasPaypal || hasManualPayment);
    const paymentStatus: DashboardStatus = hasPayment ? "good" : cartSettings.enabled ? "critical" : "skipped";

    return {
      id: "store",
      title: "商城状态",
      status: activeProducts === 0 ? "warning" : paymentStatus === "critical" ? "critical" : "good",
      summary: cartSettings.enabled
        ? hasPayment
          ? "购物车与支付基础状态正常"
          : "购物车已开启，但支付未配置"
        : "购物车关闭，当前更适合展示 / 询盘模式",
      description: `默认货币：${currencySettings.defaultCurrency}`,
      metrics: [
        { label: "产品总数", value: totalProducts },
        { label: "ACTIVE", value: activeProducts, tone: activeProducts > 0 ? "good" : "warning" },
        { label: "购物车", value: cartSettings.enabled ? "开启" : "关闭", tone: cartSettings.enabled ? "good" : "info" },
        { label: "支付", value: hasPayment ? "已配置" : cartSettings.enabled ? "未配置" : "已跳过", tone: paymentStatus }
      ],
      actions: [
        { label: "管理产品", href: "/admin/products" },
        { label: "购物车设置", href: "/admin/cart-settings" },
        { label: "支付设置", href: "/admin/payments" }
      ]
    };
  } catch {
    return {
      id: "store",
      title: "商城状态",
      status: "skipped",
      summary: "暂时无法读取商城状态",
      description: "可以进入产品、购物车和支付设置页人工确认。",
      actions: [
        { label: "管理产品", href: "/admin/products" },
        { label: "购物车设置", href: "/admin/cart-settings" }
      ]
    };
  }
}

async function getLanguageCard(): Promise<DashboardCard> {
  const settings = await getSiteLanguageSettings();
  const enabled = settings.enabledLocales.map((locale) => getLocaleConfig(locale));
  const disabled = builtInLocales.filter((locale) => !settings.enabledLocales.includes(locale.code));
  const defaultLocale = getLocaleConfig(settings.defaultLocale);
  const rtlEnabled = enabled.some((locale) => locale.direction === "rtl");

  return {
    id: "languages",
    title: "语言设置",
    status: settings.enabledLocales.length > 0 ? "good" : "critical",
    summary: `默认语言：${defaultLocale.nativeLabel}`,
    description: disabled.length
      ? `禁用语言：${disabled.map((locale) => locale.nativeLabel).join("、")}`
      : "全部内置语言均已启用。",
    metrics: [
      { label: "启用语言", value: enabled.length },
      { label: "禁用语言", value: disabled.length, tone: disabled.length ? "info" : "good" },
      { label: "RTL", value: rtlEnabled ? "已启用" : "未启用", tone: rtlEnabled ? "good" : "skipped" }
    ],
    issues: [
      {
        label: enabled.map((locale) => `${locale.flag} ${locale.nativeLabel}`).join("、") || "没有启用语言",
        status: settings.enabledLocales.length > 0 ? "good" : "critical"
      }
    ],
    actions: [{ label: "语言设置", href: "/admin/settings/languages" }]
  };
}

async function getSeoCard(): Promise<DashboardCard> {
  const [siteSettings, seoSettings, searchSettings, googleSettings, languageSettings] = await Promise.all([
    getSiteSettings(),
    getSeoSettings(),
    getSearchEngineSubmissionSettings(),
    getGoogleIntegrationsSettings(),
    getSiteLanguageSettings()
  ]);
  const hasTitle = Boolean(seoSettings.defaultTitle?.trim() || siteSettings.homeSeoSettings.title?.trim());
  const hasDescription = Boolean(seoSettings.defaultDescription?.trim() || siteSettings.homeSeoSettings.description?.trim());
  const hasAnyVerification = Boolean(
    googleSettings.searchConsole.verificationCode ||
    searchSettings.verification.bing ||
    searchSettings.verification.baidu ||
    searchSettings.verification.yandex
  );
  const verificationLabels = [
    googleSettings.searchConsole.verificationCode ? "Google" : null,
    searchSettings.verification.bing ? "Bing" : null,
    searchSettings.verification.baidu ? "Baidu" : null,
    searchSettings.verification.yandex ? "Yandex" : null
  ].filter(Boolean);
  const hasIndexNow = searchSettings.indexNow.enabled && Boolean(searchSettings.indexNow.key);
  const warningCount = [!hasTitle, !hasDescription, !hasAnyVerification, !hasIndexNow].filter(Boolean).length;

  return {
    id: "seo",
    title: "SEO 状态",
    status: warningCount > 0 ? "warning" : "good",
    summary: warningCount > 0 ? `${warningCount} 个 SEO 建议项` : "SEO 基础状态良好",
    description: `hreflang 按 ${languageSettings.enabledLocales.length} 个启用语言输出；Dashboard 不运行 live check。`,
    metrics: [
      { label: "sitemap", value: seoSettings.sitemap.enabled ? "启用" : "关闭", tone: seoSettings.sitemap.enabled ? "good" : "warning" },
      { label: "robots", value: seoSettings.robots.enabled ? "启用" : "关闭", tone: seoSettings.robots.enabled ? "good" : "warning" },
      { label: "IndexNow", value: hasIndexNow ? "已配置" : searchSettings.indexNow.enabled ? "缺 key" : "未启用", tone: hasIndexNow ? "good" : "warning" },
      { label: "搜索验证", value: verificationLabels.length ? verificationLabels.join(", ") : "未配置", tone: hasAnyVerification ? "good" : "warning" }
    ],
    actions: [
      { label: "SEO 设置", href: "/admin/seo" },
      { label: "上线检查", href: "/admin/settings/launch-checklist" }
    ]
  };
}

export async function getAdminDashboardOverview(): Promise<AdminDashboardOverview> {
  const launchChecklist = await getSiteLaunchChecklist();
  const priorityIssues = getPriorityIssues(launchChecklist.groups);
  const cards = await Promise.all([
    getLanguageCard(),
    getSeoCard(),
    getContactCard(),
    getMediaSeoCard(),
    getBlogCard(),
    getStoreCard()
  ]);

  return {
    launch: {
      status: launchChecklist.overallStatus,
      label: launchStatusLabel(launchChecklist.overallStatus),
      summary: priorityIssues.length
        ? `当前有 ${priorityIssues.length} 个建议优先处理的问题。`
        : "关键上线项已完成。",
      priorityIssues
    },
    cards: [
      {
        id: "launch",
        title: "站点上线状态",
        status: statusFromLaunch(launchChecklist.overallStatus),
        summary: launchStatusLabel(launchChecklist.overallStatus),
        description: priorityIssues.length
          ? `建议优先处理 ${priorityIssues.length} 项。`
          : "关键上线项已完成，可以继续人工复核。",
        issues: priorityIssues.map((issue) => ({
          label: issue.label,
          status: dashboardStatusFromIssue(issue.status),
          href: issue.href
        })),
        actions: [{ label: "查看上线检查", href: "/admin/settings/launch-checklist" }]
      },
      ...cards
    ]
  };
}
