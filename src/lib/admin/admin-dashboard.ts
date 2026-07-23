import "server-only";

import type { Prisma } from "@prisma/client";
import { getMediaSeoAuditData } from "@/lib/admin/media-seo-audit";
import { orderStatusLabels, paymentStatusLabels } from "@/lib/admin/order-status";
import {
  dashboardStatusLabel,
  getDashboardDateRange,
  resolveDashboardMode,
  resolveLaunchDisplay,
  selectCurrencySafeRevenue,
  sortDashboardTasks,
  type DashboardMode,
  type DashboardStatus,
  type DashboardTaskCandidate
} from "@/lib/admin/admin-dashboard-helpers";
import {
  getSiteLaunchChecklist,
  type LaunchChecklistItem,
  type LaunchChecklistOverallStatus,
  type SiteLaunchMediaSummary
} from "@/lib/admin/site-launch-checklist";
import { type Locale } from "@/i18n/routing";
import { formatOrderAmount } from "@/lib/order-format";
import { prisma } from "@/lib/prisma";
import { getSearchEngineSubmissionSettings } from "@/lib/seo/search-engine-submission-settings";
import { getSeoSettings, resolveHomepageSeo } from "@/lib/seo/seo-settings";
import { getLocaleConfig } from "@/lib/site-languages";
import { defaultCartSettings, getCartSettings } from "@/lib/settings/cart-settings";
import { defaultCurrencySettings, getCurrencySettings } from "@/lib/settings/currency-settings";
import { getGoogleIntegrationsSettings } from "@/lib/settings/google-integrations-settings";
import {
  getNotificationSettings,
  defaultNotificationSettings,
  toPublicNotificationSettings
} from "@/lib/settings/notification-settings";
import { defaultPaymentSettings, getPaymentSettings, toPublicPaymentSettings } from "@/lib/settings/payment-settings";
import { defaultSiteLanguageSettings, getSiteLanguageSettings } from "@/lib/settings/site-language-settings";
import { defaultSiteSettings, getSiteSettings } from "@/lib/settings/site-settings";
import { normalizeSiteTimeZone, siteTimeZoneLabel } from "@/lib/site-time-zone";

export type { DashboardMode, DashboardStatus } from "@/lib/admin/admin-dashboard-helpers";

export type DashboardMetric = {
  label: string;
  value: string | number;
  tone?: DashboardStatus;
};

export type DashboardAction = {
  label: string;
  href: string;
};

export type DashboardKpi = {
  id: string;
  label: string;
  value: string | number;
  description: string;
  tone?: DashboardStatus;
  href?: string;
};

export type DashboardTask = DashboardTaskCandidate;

export type DashboardRecentItem = {
  id: string;
  title: string;
  meta: string;
  description?: string;
  statusLabel?: string;
  status?: DashboardStatus;
  timestamp: string;
  href?: string;
};

export type DashboardRecentGroup = {
  id: string;
  title: string;
  emptyLabel: string;
  available: boolean;
  items: DashboardRecentItem[];
  href: string;
  actionLabel: string;
};

export type DashboardModuleCard = {
  id: string;
  title: string;
  status: DashboardStatus;
  statusLabel?: string;
  summary: string;
  available: boolean;
  metrics: DashboardMetric[];
  primaryAction: DashboardAction;
  secondaryActions?: DashboardAction[];
};

export type DashboardHealthCard = {
  id: string;
  title: string;
  status: DashboardStatus;
  statusLabel?: string;
  summary: string;
  available: boolean;
  metrics: DashboardMetric[];
  action: DashboardAction;
};

export type DashboardSiteStatus = {
  id: string;
  label: string;
  status: DashboardStatus;
  statusLabel?: string;
  summary: string;
};

export type DashboardLaunch = {
  available: boolean;
  status: LaunchChecklistOverallStatus | null;
  display: ReturnType<typeof resolveLaunchDisplay>;
  label: string;
  summary: string;
  blockers: number;
  warnings: number;
  priorityIssues: Array<LaunchChecklistItem & { groupLabel: string }>;
};

export type AdminDashboardOverview = {
  mode: DashboardMode;
  modeLabel: string;
  timeZone: string;
  timeZoneLabel: string;
  generatedAt: string;
  kpis: DashboardKpi[];
  launch: DashboardLaunch;
  tasks: DashboardTask[];
  siteStatus: DashboardSiteStatus[];
  recentGroups: DashboardRecentGroup[];
  businessModules: DashboardModuleCard[];
  healthCards: DashboardHealthCard[];
};

type ModuleResult<T> =
  | { available: true; data: T }
  | { available: false; data: null };

type SettingsSnapshot = Awaited<ReturnType<typeof loadSettingsSnapshot>>;
type ProductSummary = Awaited<ReturnType<typeof loadProductSummary>>;
type OrderSummary = Awaited<ReturnType<typeof loadOrderSummary>>;
type InquirySummary = Awaited<ReturnType<typeof loadInquirySummary>>;
type SeoSummary = Awaited<ReturnType<typeof loadSeoSummary>>;
type MediaSummary = Awaited<ReturnType<typeof loadMediaSummary>>;

function hasText(value: string | null | undefined) {
  return Boolean(value?.trim());
}

function formatDashboardDate(
  value: Date | null | undefined,
  includeYear: boolean,
  timeZone: string
) {
  if (!value) return "暂无";
  return new Intl.DateTimeFormat("zh-CN", {
    ...(includeYear ? { year: "numeric" as const } : {}),
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: normalizeSiteTimeZone(timeZone)
  }).format(value);
}

function truncate(value: string, max = 76) {
  const normalized = value.replace(/\s+/g, " ").trim();
  return normalized.length > max ? `${normalized.slice(0, max)}…` : normalized;
}

function maskEmail(value: string) {
  const [local = "", domain = ""] = value.trim().split("@");
  if (!local || !domain) return "邮箱已隐藏";
  return `${local.slice(0, 1)}***@${domain}`;
}

async function safeModule<T>(loader: () => Promise<T>): Promise<ModuleResult<T>> {
  try {
    return { available: true, data: await loader() };
  } catch {
    return { available: false, data: null };
  }
}

function paymentReady(settings: SettingsSnapshot) {
  const payment = settings.payment;
  const hasStripe = Boolean(
    payment.stripe.enabled && payment.stripe.publishableKey && payment.stripe.hasSecretKey
  );
  const hasPaypal = Boolean(
    payment.paypal.enabled && payment.paypal.clientId && payment.paypal.hasClientSecret
  );
  const hasAlipay = Boolean(
    payment.alipay.enabled && (
      payment.alipay.mode === "manual_qr"
        ? payment.alipay.qrCodeUrl
        : payment.alipay.appId && payment.alipay.hasAppPrivateKey && payment.alipay.hasAlipayPublicKey
    )
  );
  const hasWechatPay = Boolean(
    payment.wechatPay.enabled && (
      payment.wechatPay.mode === "manual_qr"
        ? payment.wechatPay.qrCodeUrl
        : payment.wechatPay.appId && payment.wechatPay.mchId && payment.wechatPay.hasApiV3Key
    )
  );
  return hasStripe || hasPaypal || hasAlipay || hasWechatPay;
}

function notificationState(settings: SettingsSnapshot) {
  const notification = settings.notification;
  const telegramReady = Boolean(
    notification.telegramEnabled && notification.hasTelegramBotToken && hasText(notification.telegramChatId)
  );
  const smtpReady = Boolean(
    notification.emailEnabled &&
    notification.emailProvider === "smtp" &&
    hasText(notification.smtpHost) &&
    hasText(notification.smtpUser) &&
    notification.hasSmtpPassword
  );
  const gmailReady = Boolean(
    notification.emailEnabled &&
    notification.emailProvider === "gmail_api" &&
    hasText(notification.gmailClientId) &&
    notification.hasGmailClientSecret &&
    notification.hasGmailRefreshToken &&
    hasText(notification.gmailSenderEmail)
  );
  const enabled = notification.telegramEnabled || notification.emailEnabled;
  return { enabled, ready: telegramReady || smtpReady || gmailReady };
}

async function loadSettingsSnapshot() {
  const [cart, rawPayment, currency, rawNotification, languages, site] = await Promise.all([
    getCartSettings(),
    getPaymentSettings(),
    getCurrencySettings(),
    getNotificationSettings(),
    getSiteLanguageSettings(),
    getSiteSettings()
  ]);

  return {
    cart,
    payment: toPublicPaymentSettings(rawPayment),
    currency,
    notification: toPublicNotificationSettings(rawNotification),
    languages,
    site
  };
}

async function loadOrderSummary(now: Date, defaultCurrency: string, timeZone: string) {
  const { todayStart, tomorrowStart, sevenDaysStart } = getDashboardDateRange(now, timeZone);
  const pendingWhere: Prisma.OrderWhereInput = {
    deletedAt: null,
    status: { notIn: ["completed", "cancelled"] },
    OR: [
      { status: "pending" },
      { paymentStatus: "unpaid" },
      { paymentReviewStatus: "submitted" }
    ]
  };

  const [today, pending, completed, cancelledOrRefunded, recent, revenueRows] = await Promise.all([
    prisma.order.count({ where: { deletedAt: null, createdAt: { gte: todayStart, lt: tomorrowStart } } }),
    prisma.order.count({ where: pendingWhere }),
    prisma.order.count({ where: { deletedAt: null, status: "completed" } }),
    prisma.order.count({
      where: {
        deletedAt: null,
        OR: [{ status: "cancelled" }, { paymentStatus: "refunded" }]
      }
    }),
    prisma.order.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        orderNumber: true,
        name: true,
        email: true,
        totalAmount: true,
        currency: true,
        status: true,
        paymentStatus: true,
        createdAt: true
      }
    }),
    prisma.order.groupBy({
      by: ["currency"],
      where: {
        deletedAt: null,
        createdAt: { gte: sevenDaysStart, lte: now },
        paymentStatus: "paid",
        status: { not: "cancelled" }
      },
      _count: { _all: true },
      _sum: { totalAmount: true }
    })
  ]);
  const revenue = selectCurrencySafeRevenue(
    revenueRows.map((row) => ({
      currency: row.currency,
      orderCount: row._count._all,
      total: row._sum.totalAmount?.toString() ?? "0"
    })),
    defaultCurrency
  );

  return {
    today,
    pending,
    completed,
    cancelledOrRefunded,
    revenue,
    recent: recent.map((order) => ({
      id: order.id,
      title: order.orderNumber,
      meta: `${order.name || maskEmail(order.email)} · ${formatOrderAmount(order.totalAmount, order.currency, "zh")}`,
      description: paymentStatusLabels[order.paymentStatus as keyof typeof paymentStatusLabels] ?? order.paymentStatus,
      statusLabel: orderStatusLabels[order.status as keyof typeof orderStatusLabels] ?? order.status,
      status: order.status === "cancelled" ? "critical" as const : order.status === "completed" ? "good" as const : "warning" as const,
      timestamp: formatDashboardDate(order.createdAt, false, timeZone),
      href: `/admin/orders/${order.id}`
    }))
  };
}

async function loadInquirySummary(now: Date, timeZone: string) {
  const { sevenDaysStart } = getDashboardDateRange(now, timeZone);
  const guestOnly = { userId: null } as const;
  const [total, recent7Days, pending, latest, recent, customers] = await Promise.all([
    prisma.contactMessage.count({ where: guestOnly }),
    prisma.contactMessage.count({ where: { ...guestOnly, createdAt: { gte: sevenDaysStart, lte: now } } }),
    prisma.contactMessage.count({ where: { ...guestOnly, status: { in: ["new", "in_progress"] } } }),
    prisma.contactMessage.findFirst({ where: guestOnly, select: { createdAt: true }, orderBy: { createdAt: "desc" } }),
    prisma.contactMessage.findMany({
      where: guestOnly,
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        name: true,
        companyName: true,
        email: true,
        message: true,
        status: true,
        createdAt: true
      }
    }),
    prisma.user.count({ where: { role: "customer" } })
  ]);

  return {
    total,
    recent7Days,
    pending,
    latestAt: latest?.createdAt ?? null,
    customers,
    recent: recent.map((message) => ({
      id: message.id,
      title: message.name || maskEmail(message.email),
      meta: message.companyName?.trim() || maskEmail(message.email),
      description: truncate(message.message),
      statusLabel: message.status === "new" ? "新询盘" : message.status === "in_progress" ? "跟进中" : message.status === "resolved" ? "已处理" : message.status,
      status: message.status === "new" ? "critical" as const : message.status === "in_progress" ? "warning" as const : "good" as const,
      timestamp: formatDashboardDate(message.createdAt, false, timeZone),
      href: `/admin/contact/messages/${message.id}`
    }))
  };
}

async function loadProductSummary(defaultLocale: Locale, timeZone: string) {
  const [statusRows, inventoryRows, recent] = await Promise.all([
    prisma.product.groupBy({
      by: ["status"],
      where: { deletedAt: null },
      _count: { _all: true }
    }),
    prisma.product.findMany({
      where: { deletedAt: null, status: "ACTIVE", trackInventory: true },
      select: { stockQuantity: true, lowStockThreshold: true }
    }),
    prisma.product.findMany({
      where: { deletedAt: null },
      orderBy: { updatedAt: "desc" },
      take: 5,
      select: {
        id: true,
        slug: true,
        status: true,
        updatedAt: true,
        translations: {
          where: { locale: defaultLocale },
          select: { name: true },
          take: 1
        }
      }
    })
  ]);
  const counts = Object.fromEntries(statusRows.map((row) => [row.status, row._count._all]));
  const active = counts.ACTIVE ?? 0;
  const draft = counts.DRAFT ?? 0;
  const archived = counts.ARCHIVED ?? 0;

  return {
    total: active + draft + archived,
    active,
    draft,
    archived,
    outOfStock: inventoryRows.filter((product) => product.stockQuantity <= 0).length,
    lowStock: inventoryRows.filter(
      (product) => product.stockQuantity > 0 && product.stockQuantity <= product.lowStockThreshold
    ).length,
    recent: recent.map((product) => ({
      id: `product-${product.id}`,
      title: product.translations[0]?.name || product.slug,
      meta: "产品",
      description: product.status === "ACTIVE" ? "已上架" : product.status === "DRAFT" ? "草稿" : "已封存",
      statusLabel: product.status === "ACTIVE" ? "已上架" : product.status === "DRAFT" ? "草稿" : "已封存",
      status: product.status === "ACTIVE" ? "good" as const : product.status === "DRAFT" ? "warning" as const : "skipped" as const,
      timestamp: formatDashboardDate(product.updatedAt, false, timeZone),
      updatedAt: product.updatedAt,
      href: `/admin/products/${product.id}/edit`
    }))
  };
}

async function loadBlogSummary(timeZone: string) {
  const [statusRows, recent] = await Promise.all([
    prisma.blogPost.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.blogPost.findMany({
      orderBy: { updatedAt: "desc" },
      take: 5,
      select: { id: true, title: true, status: true, updatedAt: true }
    })
  ]);
  const counts = Object.fromEntries(statusRows.map((row) => [row.status, row._count._all]));

  return {
    total: statusRows.reduce((total, row) => total + row._count._all, 0),
    published: counts.published ?? 0,
    draft: counts.draft ?? 0,
    recent: recent.map((post) => ({
      id: `blog-${post.id}`,
      title: post.title,
      meta: "Blog",
      description: post.status === "published" ? "已发布" : "草稿",
      statusLabel: post.status === "published" ? "已发布" : "草稿",
      status: post.status === "published" ? "good" as const : "warning" as const,
      timestamp: formatDashboardDate(post.updatedAt, false, timeZone),
      updatedAt: post.updatedAt,
      href: `/admin/blog/${post.id}`
    }))
  };
}

async function loadSeoSummary(
  site: SettingsSnapshot["site"],
  languages: SettingsSnapshot["languages"]
) {
  const [seo, search, google] = await Promise.all([
    getSeoSettings(),
    getSearchEngineSubmissionSettings(),
    getGoogleIntegrationsSettings()
  ]);
  const resolvedHomeLocales = languages.enabledLocales.map((locale) => (
    resolveHomepageSeo(seo, site.homeSeoSettings, locale)
  ));
  const hasTitle = resolvedHomeLocales.every((homepage) => hasText(homepage.title));
  const hasDescription = resolvedHomeLocales.every((homepage) => hasText(homepage.metaDescription));
  const verificationLabels = [
    google.searchConsole.verificationCode ? "Google" : null,
    search.verification.bing ? "Bing" : null,
    search.verification.baidu ? "Baidu" : null,
    search.verification.yandex ? "Yandex" : null
  ].filter((value): value is string => Boolean(value));
  const indexNowReady = search.indexNow.enabled && hasText(search.indexNow.key);
  const warningCount = [
    !hasTitle,
    !hasDescription,
    !seo.sitemap.enabled,
    !seo.robots.enabled,
    !indexNowReady,
    verificationLabels.length === 0
  ].filter(Boolean).length;

  return {
    warningCount,
    sitemapEnabled: seo.sitemap.enabled,
    robotsEnabled: seo.robots.enabled,
    indexNowEnabled: search.indexNow.enabled,
    indexNowReady,
    verificationLabels,
    enabledLocaleCount: languages.enabledLocales.length
  };
}

async function loadMediaSummary() {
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
  const missingAlt = data.summary.issueCounts["missing-alt"];

  return {
    totalImages: data.summary.totalImages,
    averageScore: data.summary.averageScore,
    metadataIssues,
    missingAlt,
    filenameIssues,
    variantIssues,
    issueCount: missingAlt + filenameIssues + variantIssues
  };
}

function launchPriorityIssues(groups: Awaited<ReturnType<typeof getSiteLaunchChecklist>>["groups"]) {
  const priority = (entry: LaunchChecklistItem) => {
    if (entry.status === "failed" && entry.severity === "blocker") return 0;
    if (entry.status === "failed") return 1;
    if (entry.status === "warning") return 2;
    return 99;
  };

  return groups
    .flatMap((group) => group.items.map((entry) => ({ ...entry, groupLabel: group.label })))
    .filter((entry) => priority(entry) < 99)
    .sort((left, right) => priority(left) - priority(right))
    .slice(0, 3);
}

function unavailableKpi(id: string, label: string, href: string): DashboardKpi {
  return {
    id,
    label,
    value: "暂不可用",
    description: "暂时无法读取该模块",
    tone: "skipped",
    href
  };
}

function buildKpis(
  mode: DashboardMode,
  orders: ModuleResult<OrderSummary>,
  inquiries: ModuleResult<InquirySummary>,
  products: ModuleResult<ProductSummary>
): DashboardKpi[] {
  const inquiryPending = inquiries.available
    ? {
        id: "pending-inquiries",
        label: "待处理询盘",
        value: inquiries.data.pending,
        description: "新询盘与处理中留言",
        tone: inquiries.data.pending > 0 ? "warning" as const : "good" as const,
        href: "/admin/contact/messages"
      }
    : unavailableKpi("pending-inquiries", "待处理询盘", "/admin/contact/messages");

  if (mode === "inquiry") {
    return [
      inquiryPending,
      inquiries.available
        ? {
            id: "recent-inquiries",
            label: "最近 7 天询盘",
            value: inquiries.data.recent7Days,
            description: "按站点时区自然日统计",
            href: "/admin/contact/messages"
          }
        : unavailableKpi("recent-inquiries", "最近 7 天询盘", "/admin/contact/messages"),
      products.available
        ? {
            id: "active-products",
            label: "已上架产品",
            value: products.data.active,
            description: "前台当前可见产品",
            tone: products.data.active > 0 ? "good" as const : "warning" as const,
            href: "/admin/products?status=ACTIVE"
          }
        : unavailableKpi("active-products", "已上架产品", "/admin/products?status=ACTIVE"),
      products.available
        ? {
            id: "content-to-improve",
            label: "内容待完善",
            value: products.data.draft,
            description: "当前草稿产品",
            tone: products.data.draft > 0 ? "warning" as const : "good" as const,
            href: "/admin/products?status=DRAFT"
          }
        : unavailableKpi("content-to-improve", "内容待完善", "/admin/products?status=DRAFT")
    ];
  }

  const orderKpis = orders.available
    ? [
        {
          id: "today-orders",
          label: "今日订单",
          value: orders.data.today,
          description: "今天 00:00 起（站点时区）",
          href: "/admin/orders"
        },
        orders.data.revenue.kind === "revenue"
          ? {
              id: "seven-day-revenue",
              label: "最近 7 天销售额",
              value: formatOrderAmount(
                orders.data.revenue.total,
                orders.data.revenue.currency,
                "zh"
              ),
              description: "已支付且未取消订单",
              href: "/admin/orders?paymentStatus=paid"
            }
          : {
              id: "seven-day-paid-orders",
              label: "最近 7 天已支付订单",
              value: orders.data.revenue.orderCount,
              description: `涉及 ${orders.data.revenue.currencies.length} 种货币，未混合金额`,
              href: "/admin/orders?paymentStatus=paid"
            },
        {
          id: "pending-orders",
          label: "待处理订单",
          value: orders.data.pending,
          description: "待处理、未支付或凭证待审核",
          tone: orders.data.pending > 0 ? "warning" as const : "good" as const,
          href: "/admin/orders"
        }
      ]
    : [
        unavailableKpi("today-orders", "今日订单", "/admin/orders"),
        unavailableKpi("seven-day-revenue", "最近 7 天销售额", "/admin/orders"),
        unavailableKpi("pending-orders", "待处理订单", "/admin/orders")
      ];

  return [...orderKpis, inquiryPending];
}

const representedLaunchIssueIds = new Set([
  "payment",
  "orders-readiness",
  "lead-processing",
  "media-seo",
  "media-variants",
  "contact-notification",
  "admin-channel",
  "event-routing",
  "seo-title",
  "seo-description",
  "sitemap",
  "robots",
  "indexnow",
  "verification",
  "products",
  "active-products"
]);

function buildTasks({
  mode,
  paymentIsReady,
  notification,
  orders,
  inquiries,
  products,
  seo,
  media,
  launch
}: {
  mode: DashboardMode;
  paymentIsReady: boolean;
  notification: ReturnType<typeof notificationState>;
  orders: ModuleResult<OrderSummary>;
  inquiries: ModuleResult<InquirySummary>;
  products: ModuleResult<ProductSummary>;
  seo: ModuleResult<SeoSummary>;
  media: ModuleResult<MediaSummary>;
  launch: DashboardLaunch;
}) {
  const candidates: DashboardTaskCandidate[] = [];

  if (mode === "store" && !paymentIsReady) {
    candidates.push({
      id: "payment-missing",
      label: "购物车已开启，但支付未配置",
      description: "客户无法完成可靠的在线付款流程。",
      status: "critical",
      priority: "blocker",
      href: "/admin/payments",
      actionLabel: "去设置"
    });
  }
  if (orders.available && orders.data.pending > 0) {
    candidates.push({
      id: "pending-orders",
      label: `${orders.data.pending} 个订单等待处理`,
      description: "包含待处理、未支付或付款凭证待审核订单。",
      count: orders.data.pending,
      status: "warning",
      priority: "business",
      href: "/admin/orders",
      actionLabel: "查看订单"
    });
  }
  if (inquiries.available && inquiries.data.pending > 0) {
    candidates.push({
      id: "pending-inquiries",
      label: `${inquiries.data.pending} 条询盘等待处理`,
      description: "及时跟进新询盘和处理中留言。",
      count: inquiries.data.pending,
      status: "warning",
      priority: "business",
      href: "/admin/contact/messages",
      actionLabel: "查看询盘"
    });
  }
  if (products.available && products.data.outOfStock > 0) {
    candidates.push({
      id: "out-of-stock",
      label: `${products.data.outOfStock} 个已上架产品缺货`,
      description: "检查库存或缺货下单设置。",
      count: products.data.outOfStock,
      status: "warning",
      priority: "business",
      href: "/admin/products?stock=out_of_stock",
      actionLabel: "查看产品"
    });
  }
  if (products.available && products.data.draft > 0) {
    candidates.push({
      id: "draft-products",
      label: `${products.data.draft} 个产品仍为草稿`,
      description: "可继续完善内容并完成发布检查。",
      count: products.data.draft,
      status: "warning",
      priority: "business",
      href: "/admin/products?status=DRAFT",
      actionLabel: "查看草稿"
    });
  }
  if (seo.available && seo.data.warningCount > 0) {
    candidates.push({
      id: "seo-suggestions",
      label: `${seo.data.warningCount} 个 SEO 基础建议项`,
      description: "检查标题、描述、Sitemap、Robots 与搜索提交。",
      count: seo.data.warningCount,
      status: "warning",
      priority: "config",
      href: "/admin/seo",
      actionLabel: "查看 SEO"
    });
  }
  if (media.available && media.data.issueCount > 0) {
    candidates.push({
      id: "media-suggestions",
      label: `${media.data.issueCount} 个媒体 SEO 建议项`,
      description: "优先处理缺 ALT、文件名和响应式优化图。",
      count: media.data.issueCount,
      status: "warning",
      priority: "config",
      href: "/admin/media/seo-audit",
      actionLabel: "检查媒体"
    });
  }
  if (!notification.ready) {
    candidates.push({
      id: "notification-missing",
      label: notification.enabled ? "通知渠道配置不完整" : "管理员通知渠道未启用",
      description: "建议配置 Telegram、SMTP 或 Gmail API，避免漏看订单与询盘。",
      status: "warning",
      priority: "config",
      href: "/admin/notifications",
      actionLabel: "通知设置"
    });
  }

  for (const issue of launch.priorityIssues) {
    if (representedLaunchIssueIds.has(issue.id)) continue;
    candidates.push({
      id: `launch-${issue.id}`,
      label: issue.label,
      description: issue.impact || issue.details || issue.suggestion || "请进入上线检查查看详情。",
      status: issue.status === "failed" ? "critical" : "warning",
      priority: issue.status === "failed" && issue.severity === "blocker" ? "blocker" : "warning",
      href: issue.href || "/admin/settings/launch-checklist",
      actionLabel: issue.actionLabel || "去处理"
    });
  }

  return sortDashboardTasks(candidates, 8);
}

function unavailableModule(
  id: string,
  title: string,
  action: DashboardAction
): DashboardModuleCard {
  return {
    id,
    title,
    status: "skipped",
    statusLabel: "暂不可用",
    summary: "暂时无法读取该模块",
    available: false,
    metrics: [],
    primaryAction: action
  };
}

export async function getAdminDashboardOverview(now = new Date()): Promise<AdminDashboardOverview> {
  const settingsResult = await safeModule(loadSettingsSnapshot);
  const settings = settingsResult.available
    ? settingsResult.data
    : {
        cart: defaultCartSettings,
        payment: toPublicPaymentSettings(defaultPaymentSettings),
        currency: defaultCurrencySettings,
        notification: toPublicNotificationSettings(defaultNotificationSettings),
        languages: defaultSiteLanguageSettings,
        site: defaultSiteSettings
      };
  const mode = resolveDashboardMode(settings.cart.enabled);
  const defaultLocale = settings.languages.defaultLocale as Locale;
  const timeZone = normalizeSiteTimeZone(settings.site.siteTimeZone);

  const [orders, inquiries, products, blog, seo, media] = await Promise.all([
    safeModule(() => loadOrderSummary(now, settings.currency.defaultCurrency, timeZone)),
    safeModule(() => loadInquirySummary(now, timeZone)),
    safeModule(() => loadProductSummary(defaultLocale, timeZone)),
    safeModule(() => loadBlogSummary(timeZone)),
    safeModule(() => loadSeoSummary(settings.site, settings.languages)),
    safeModule(loadMediaSummary)
  ]);
  const launchMediaSummary: SiteLaunchMediaSummary = media.available
    ? {
        available: true,
        totalImages: media.data.totalImages,
        averageScore: media.data.averageScore,
        metadataIssues: media.data.metadataIssues,
        filenameIssues: media.data.filenameIssues,
        variantIssues: media.data.variantIssues
      }
    : {
        available: false,
        totalImages: 0,
        averageScore: 0,
        metadataIssues: 0,
        filenameIssues: 0,
        variantIssues: 0
      };
  const launchResult = await safeModule(() => getSiteLaunchChecklist({ mediaSummary: launchMediaSummary }));
  const launch: DashboardLaunch = launchResult.available
    ? {
        available: true,
        status: launchResult.data.overallStatus,
        display: resolveLaunchDisplay(
          launchResult.data.overallStatus,
          launchResult.data.summary.blockers
        ),
        label: launchResult.data.overallStatus === "ready"
          ? "站点关键上线项已完成"
          : launchResult.data.overallStatus === "not_ready"
            ? "站点暂不适合上线"
            : "站点可以继续配置",
        summary: launchResult.data.overallStatus === "ready"
          ? "建议继续进行人工复核。"
          : launchResult.data.overallStatus === "not_ready"
            ? `${launchResult.data.summary.blockers} 个阻塞项需要优先处理。`
            : `还有 ${launchResult.data.summary.warnings} 项建议处理。`,
        blockers: launchResult.data.summary.blockers,
        warnings: launchResult.data.summary.warnings,
        priorityIssues: launchPriorityIssues(launchResult.data.groups)
      }
    : {
        available: false,
        status: null,
        display: "unavailable",
        label: "上线检查暂时无法读取",
        summary: "可进入上线检查页面重试。",
        blockers: 0,
        warnings: 0,
        priorityIssues: []
      };
  const isPaymentReady = paymentReady(settings);
  const notifications = notificationState(settings);
  const kpis = buildKpis(mode, orders, inquiries, products);
  const tasks = buildTasks({
    mode,
    paymentIsReady: isPaymentReady,
    notification: notifications,
    orders,
    inquiries,
    products,
    seo,
    media,
    launch
  });

  const launchSiteStatus: DashboardSiteStatus = launch.available
    ? {
        id: "launch",
        label: "上线检查",
        status: launch.status === "ready" ? "good" : launch.status === "not_ready" ? "critical" : "warning",
        summary: launch.summary
      }
    : {
        id: "launch",
        label: "上线检查",
        status: "skipped",
        statusLabel: "暂不可用",
        summary: "暂时无法读取"
      };
  const commerceStatus: DashboardSiteStatus = mode === "inquiry"
    ? {
        id: "commerce",
        label: "商城与支付",
        status: "skipped",
        statusLabel: "未启用",
        summary: "购物车已关闭，当前为展示 / 询盘模式"
      }
    : {
        id: "commerce",
        label: "商城与支付",
        status: isPaymentReady ? "good" : "critical",
        summary: isPaymentReady ? "购物车与支付可用" : "购物车开启，但支付未配置"
      };
  const seoStatus: DashboardSiteStatus = seo.available
    ? {
        id: "seo",
        label: "SEO 基础",
        status: seo.data.warningCount ? "warning" : "good",
        summary: seo.data.warningCount ? `${seo.data.warningCount} 个建议项` : "基础配置正常"
      }
    : { id: "seo", label: "SEO 基础", status: "skipped", statusLabel: "暂不可用", summary: "暂时无法读取" };
  const mediaStatus: DashboardSiteStatus = media.available
    ? {
        id: "media",
        label: "媒体 SEO",
        status: media.data.totalImages === 0 ? "info" : media.data.issueCount ? "warning" : "good",
        statusLabel: media.data.totalImages === 0 ? "暂无数据" : undefined,
        summary: media.data.totalImages === 0 ? "暂无图片" : media.data.issueCount ? `${media.data.issueCount} 个建议项` : "图片摘要正常"
      }
    : { id: "media", label: "媒体 SEO", status: "skipped", statusLabel: "暂不可用", summary: "暂时无法读取" };
  const languageStatus: DashboardSiteStatus = {
    id: "languages",
    label: "语言配置",
    status: settings.languages.enabledLocales.length ? "good" : "critical",
    summary: `${settings.languages.enabledLocales.length} 个启用语言`
  };
  const notificationStatus: DashboardSiteStatus = {
    id: "notifications",
    label: "通知配置",
    status: notifications.ready ? "good" : notifications.enabled ? "warning" : "skipped",
    statusLabel: notifications.ready ? undefined : notifications.enabled ? "注意" : "未启用",
    summary: notifications.ready ? "至少一个渠道可用" : notifications.enabled ? "配置不完整" : "尚未启用通知渠道"
  };

  const recentContent = [
    ...(products.available ? products.data.recent : []),
    ...(blog.available ? blog.data.recent : [])
  ]
    .sort((left, right) => right.updatedAt.getTime() - left.updatedAt.getTime())
    .slice(0, 5)
    .map((item) => ({
      id: item.id,
      title: item.title,
      meta: item.meta,
      description: item.description,
      statusLabel: item.statusLabel,
      status: item.status,
      timestamp: item.timestamp,
      href: item.href
    }));
  const recentGroups: DashboardRecentGroup[] = mode === "store"
    ? [
        {
          id: "orders",
          title: "最近订单",
          emptyLabel: "暂无订单",
          available: orders.available,
          items: orders.available ? orders.data.recent : [],
          href: "/admin/orders",
          actionLabel: "查看全部订单"
        },
        {
          id: "inquiries",
          title: "最近询盘",
          emptyLabel: "暂无访客留言或询盘",
          available: inquiries.available,
          items: inquiries.available ? inquiries.data.recent : [],
          href: "/admin/contact/messages",
          actionLabel: "查看全部询盘"
        }
      ]
    : [
        {
          id: "inquiries",
          title: "最近询盘",
          emptyLabel: "暂无访客留言或询盘",
          available: inquiries.available,
          items: inquiries.available ? inquiries.data.recent : [],
          href: "/admin/contact/messages",
          actionLabel: "查看全部询盘"
        },
        {
          id: "content",
          title: "最近内容更新",
          emptyLabel: "暂无内容更新",
          available: products.available || blog.available,
          items: recentContent,
          href: "/admin/products",
          actionLabel: "管理内容"
        }
      ];

  const storeModule = products.available
    ? {
        id: "store",
        title: "商城与产品",
        status: products.data.active > 0 ? "good" as const : "warning" as const,
        summary: mode === "store" ? "商城购买路径已启用" : "当前为展示 / 询盘模式",
        available: true,
        metrics: [
          { label: "产品总数", value: products.data.total },
          { label: "已上架", value: products.data.active, tone: products.data.active ? "good" as const : "warning" as const },
          { label: "草稿", value: products.data.draft, tone: products.data.draft ? "warning" as const : "good" as const },
          { label: "低库存 / 缺货", value: `${products.data.lowStock} / ${products.data.outOfStock}`, tone: products.data.lowStock + products.data.outOfStock > 0 ? "warning" as const : "good" as const },
          { label: "购物车", value: settings.cart.enabled ? "开启" : "关闭", tone: settings.cart.enabled ? "good" as const : "skipped" as const },
          { label: "支付", value: isPaymentReady ? "已配置" : mode === "store" ? "未配置" : "当前非必需", tone: isPaymentReady ? "good" as const : mode === "store" ? "critical" as const : "skipped" as const },
          { label: "默认货币", value: settings.currency.defaultCurrency }
        ],
        primaryAction: { label: "管理产品", href: "/admin/products" },
        secondaryActions: [
          { label: "购物车设置", href: "/admin/cart-settings" },
          { label: "支付设置", href: "/admin/payments" }
        ]
      }
    : unavailableModule("store", "商城与产品", { label: "管理产品", href: "/admin/products" });
  const orderModule = orders.available
    ? {
        id: "orders",
        title: "订单处理",
        status: orders.data.pending > 0 ? "warning" as const : "good" as const,
        summary: orders.data.pending > 0 ? `${orders.data.pending} 个订单需要处理` : "订单队列当前无待办",
        available: true,
        metrics: [
          { label: "今日订单", value: orders.data.today },
          { label: "待处理", value: orders.data.pending, tone: orders.data.pending ? "warning" as const : "good" as const },
          { label: "已完成", value: orders.data.completed },
          { label: "取消 / 退款", value: orders.data.cancelledOrRefunded, tone: orders.data.cancelledOrRefunded ? "info" as const : "good" as const }
        ],
        primaryAction: { label: "查看订单", href: "/admin/orders" }
      }
    : unavailableModule("orders", "订单处理", { label: "查看订单", href: "/admin/orders" });
  const inquiryModule = inquiries.available
    ? {
        id: "inquiries",
        title: "询盘与客户",
        status: inquiries.data.pending > 0 ? "warning" as const : "good" as const,
        summary: inquiries.data.pending > 0 ? `${inquiries.data.pending} 条询盘待跟进` : "询盘队列当前无待办",
        available: true,
        metrics: [
          { label: "累计询盘", value: inquiries.data.total },
          { label: "最近 7 天", value: inquiries.data.recent7Days },
          { label: "待处理", value: inquiries.data.pending, tone: inquiries.data.pending ? "warning" as const : "good" as const },
          { label: "最近一条", value: formatDashboardDate(inquiries.data.latestAt, false, timeZone) },
          { label: "注册客户", value: inquiries.data.customers }
        ],
        primaryAction: { label: "查看询盘", href: "/admin/contact/messages" },
        secondaryActions: [{ label: "客户概览", href: "/admin/customers" }]
      }
    : unavailableModule("inquiries", "询盘与客户", { label: "查看询盘", href: "/admin/contact/messages" });
  const contentModule = products.available && blog.available
    ? {
        id: "content",
        title: "内容运营",
        status: blog.data.published + products.data.active > 0 ? "good" as const : "warning" as const,
        summary: "集中查看 Blog 与产品内容状态",
        available: true,
        metrics: [
          { label: "已发布 Blog", value: blog.data.published },
          { label: "Blog 草稿", value: blog.data.draft, tone: blog.data.draft ? "warning" as const : "good" as const },
          { label: "已上架产品", value: products.data.active },
          { label: "产品草稿", value: products.data.draft, tone: products.data.draft ? "warning" as const : "good" as const }
        ],
        primaryAction: { label: "管理 Blog", href: "/admin/blog/posts" },
        secondaryActions: [{ label: "管理产品", href: "/admin/products" }]
      }
    : unavailableModule("content", "内容运营", { label: "管理 Blog", href: "/admin/blog/posts" });

  const seoHealth: DashboardHealthCard = seo.available
    ? {
        id: "seo",
        title: "SEO 状态",
        status: seo.data.warningCount ? "warning" : "good",
        summary: seo.data.warningCount ? `${seo.data.warningCount} 个建议项` : "SEO 基础状态良好",
        available: true,
        metrics: [
          { label: "Sitemap", value: seo.data.sitemapEnabled ? "启用" : "关闭", tone: seo.data.sitemapEnabled ? "good" : "warning" },
          { label: "Robots", value: seo.data.robotsEnabled ? "启用" : "关闭", tone: seo.data.robotsEnabled ? "good" : "warning" },
          { label: "IndexNow", value: seo.data.indexNowReady ? "已配置" : seo.data.indexNowEnabled ? "缺少 Key" : "未启用", tone: seo.data.indexNowReady ? "good" : "warning" },
          { label: "搜索验证", value: seo.data.verificationLabels.length ? seo.data.verificationLabels.join("、") : "未配置", tone: seo.data.verificationLabels.length ? "good" : "warning" }
        ],
        action: { label: "查看 SEO 设置", href: "/admin/seo" }
      }
    : {
        id: "seo",
        title: "SEO 状态",
        status: "skipped",
        statusLabel: "暂不可用",
        summary: "暂时无法读取该模块",
        available: false,
        metrics: [],
        action: { label: "查看 SEO 设置", href: "/admin/seo" }
      };
  const mediaHealth: DashboardHealthCard = media.available
    ? {
        id: "media",
        title: "媒体 SEO",
        status: media.data.totalImages === 0 ? "info" : media.data.issueCount ? "warning" : "good",
        statusLabel: media.data.totalImages === 0 ? "暂无数据" : undefined,
        summary: media.data.totalImages === 0 ? "暂无图片媒体" : media.data.issueCount ? `${media.data.issueCount} 个建议项` : "媒体 SEO 摘要正常",
        available: true,
        metrics: [
          { label: "图片总数", value: media.data.totalImages },
          { label: "缺 ALT", value: media.data.missingAlt, tone: media.data.missingAlt ? "warning" : "good" },
          { label: "文件名待优化", value: media.data.filenameIssues, tone: media.data.filenameIssues ? "warning" : "good" },
          { label: "缺优化图", value: media.data.variantIssues, tone: media.data.variantIssues ? "warning" : "good" }
        ],
        action: { label: "查看媒体 SEO", href: "/admin/media/seo-audit" }
      }
    : {
        id: "media",
        title: "媒体 SEO",
        status: "skipped",
        statusLabel: "暂不可用",
        summary: "暂时无法读取该模块",
        available: false,
        metrics: [],
        action: { label: "查看媒体 SEO", href: "/admin/media/seo-audit" }
      };
  const defaultLanguage = getLocaleConfig(settings.languages.defaultLocale);
  const languageHealth: DashboardHealthCard = {
    id: "languages",
    title: "语言设置",
    status: settings.languages.enabledLocales.length ? "good" : "critical",
    summary: `默认语言：${defaultLanguage.nativeLabel}`,
    available: true,
    metrics: [
      { label: "启用语言", value: settings.languages.enabledLocales.length },
      { label: "默认语言", value: defaultLanguage.nativeLabel },
      { label: "RTL", value: settings.languages.enabledLocales.includes("ar") ? "已启用" : "未启用", tone: settings.languages.enabledLocales.includes("ar") ? "good" : "skipped" }
    ],
    action: { label: "语言设置", href: "/admin/settings/languages" }
  };
  const notificationHealth: DashboardHealthCard = {
    id: "notifications",
    title: "通知配置",
    status: notifications.ready ? "good" : notifications.enabled ? "warning" : "skipped",
    statusLabel: notifications.ready ? undefined : notifications.enabled ? "注意" : "未启用",
    summary: notifications.ready ? "至少一个管理员通知渠道可用" : notifications.enabled ? "已启用渠道的配置不完整" : "尚未启用通知渠道",
    available: true,
    metrics: [
      { label: "Email", value: settings.notification.emailEnabled ? "启用" : "关闭", tone: settings.notification.emailEnabled ? "info" : "skipped" },
      { label: "Telegram", value: settings.notification.telegramEnabled ? "启用" : "关闭", tone: settings.notification.telegramEnabled ? "info" : "skipped" }
    ],
    action: { label: "通知设置", href: "/admin/notifications" }
  };
  const productionHealth: DashboardHealthCard = {
    id: "production",
    title: "生产健康",
    status: "skipped",
    statusLabel: "需单独检查",
    summary: "Dashboard 不访问线上 URL 或运行服务器检查。",
    available: true,
    metrics: [
      { label: "Live Check", value: "未自动运行", tone: "skipped" },
      { label: "外部 API", value: "未调用", tone: "skipped" }
    ],
    action: { label: "查看生产健康", href: "/admin/settings/production-health" }
  };

  return {
    mode,
    modeLabel: mode === "store" ? "商城模式" : "展示 / 询盘模式",
    timeZone,
    timeZoneLabel: siteTimeZoneLabel(timeZone),
    generatedAt: formatDashboardDate(now, true, timeZone),
    kpis,
    launch,
    tasks,
    siteStatus: [launchSiteStatus, commerceStatus, seoStatus, mediaStatus, languageStatus, notificationStatus],
    recentGroups,
    businessModules: [storeModule, orderModule, inquiryModule, contentModule],
    healthCards: [seoHealth, mediaHealth, languageHealth, notificationHealth, productionHealth]
  };
}

export { dashboardStatusLabel };
