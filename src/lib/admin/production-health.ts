import "server-only";

import { constants } from "node:fs";
import { access, readFile } from "node:fs/promises";
import path from "node:path";

import { prisma } from "@/lib/prisma";
import { getSearchEngineSubmissionSettings } from "@/lib/seo/search-engine-submission-settings";
import { getSeoSettings, normalizeSiteUrl } from "@/lib/seo/seo-settings";
import { getAiLocalizationSettings, toPublicAiLocalizationSettings } from "@/lib/settings/ai-localization-settings";
import { getCartSettings } from "@/lib/settings/cart-settings";
import { getContactSettings } from "@/lib/settings/contact-settings";
import { getCookieConsentSettings } from "@/lib/settings/cookie-consent-settings";
import { getPublishedPolicySitemapPages } from "@/lib/content/policies";
import { getNotificationSettings, toPublicNotificationSettings } from "@/lib/settings/notification-settings";
import { getPaymentSettings, toPublicPaymentSettings } from "@/lib/settings/payment-settings";
import { getSiteSettings } from "@/lib/settings/site-settings";
import { getUploadBaseDir } from "@/lib/uploads/upload-security";

export type ProductionHealthStatus = "pass" | "warning" | "fail" | "info" | "skipped";

export type ProductionHealthItem = {
  id: string;
  label: string;
  status: ProductionHealthStatus;
  message: string;
  detail?: string;
  actionHref?: string;
  actionLabel?: string;
};

export type ProductionHealthGroup = {
  id: string;
  title: string;
  description?: string;
  items: ProductionHealthItem[];
};

export type ProductionHealthReport = {
  summary: {
    total: number;
    pass: number;
    warning: number;
    fail: number;
    info: number;
    skipped: number;
  };
  groups: ProductionHealthGroup[];
};

const bootedAt = new Date();

function hasEnv(name: string) {
  return Boolean(process.env[name]?.trim());
}

function envItem(
  name: string,
  required: boolean,
  actionHref?: string,
  missingStatus: Extract<ProductionHealthStatus, "fail" | "warning"> = "fail"
): ProductionHealthItem {
  const configured = hasEnv(name);
  return {
    id: `env-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    label: name,
    status: configured ? "pass" : required ? missingStatus : "info",
    message: configured
      ? "已配置。"
      : required
        ? missingStatus === "fail"
          ? "未配置，生产环境需要补齐。"
          : "当前进程环境未配置；请确认后台加密配置是否已保存完整。"
        : "未配置；如果未启用对应功能，这是正常的。",
    detail: "只检查是否存在，不显示真实值。",
    actionHref,
    actionLabel: actionHref ? "去设置" : undefined
  };
}

function item(
  id: string,
  label: string,
  status: ProductionHealthStatus,
  message: string,
  detail?: string,
  actionHref?: string,
  actionLabel = "查看"
): ProductionHealthItem {
  return { id, label, status, message, detail, actionHref, actionLabel };
}

function configSourceItem({
  id,
  label,
  featureEnabled,
  envNames,
  savedConfigReady,
  savedConfigLabel,
  actionHref
}: {
  id: string;
  label: string;
  featureEnabled: boolean;
  envNames: string[];
  savedConfigReady: boolean;
  savedConfigLabel: string;
  actionHref?: string;
}): ProductionHealthItem {
  const envConfigured = envNames.some(hasEnv);
  const detail = `后台配置：${savedConfigLabel}；环境变量：${envNames.join(" / ")}。只检查配置来源，不显示真实值。`;

  if (!featureEnabled) {
    return item(id, label, "info", "功能未启用；缺少该配置不影响当前功能。", detail, actionHref, "去设置");
  }

  if (savedConfigReady) {
    return item(id, label, "pass", "后台配置已保存；环境变量未配置不影响当前功能。", detail, actionHref, "去设置");
  }

  if (envConfigured) {
    return item(
      id,
      label,
      "warning",
      "功能已启用，但后台保存配置不完整；检测到环境变量存在，请确认当前功能是否读取该来源，建议补齐后台配置。",
      detail,
      actionHref,
      "去设置"
    );
  }

  return item(id, label, "warning", "功能已启用但配置不完整，请补齐后台配置或确认环境变量来源。", detail, actionHref, "去设置");
}

function sanitizeError(error: unknown) {
  if (!(error instanceof Error)) return "Unknown error.";
  return error.message
    .replace(/mysql:\/\/[^\s]+/gi, "[redacted database url]")
    .replace(/\/\/[^:@\s]+:[^@\s]+@/g, "//[redacted]@")
    .slice(0, 240);
}

async function readPackageVersion() {
  try {
    const source = await readFile(path.join(process.cwd(), "package.json"), "utf8");
    const parsed = JSON.parse(source) as { version?: unknown };
    return typeof parsed.version === "string" && parsed.version.trim() ? parsed.version.trim() : "unknown";
  } catch {
    return "unknown";
  }
}

async function readGitCommitHash() {
  const envHash = process.env.NEXT_PUBLIC_COMMIT_SHA || process.env.COMMIT_SHA || process.env.VERCEL_GIT_COMMIT_SHA;
  if (envHash?.trim()) return envHash.trim().slice(0, 12);

  try {
    const gitDir = path.join(process.cwd(), ".git");
    const head = (await readFile(path.join(gitDir, "HEAD"), "utf8")).trim();
    if (!head.startsWith("ref:")) return head.slice(0, 12);
    const refPath = head.replace(/^ref:\s*/, "");
    const refHash = (await readFile(path.join(gitDir, refPath), "utf8")).trim();
    return refHash.slice(0, 12) || "unknown";
  } catch {
    return "unknown";
  }
}

async function pathAccessStatus(targetPath: string) {
  try {
    await access(targetPath, constants.R_OK);
    return "readable" as const;
  } catch (error) {
    return error && typeof error === "object" && "code" in error && error.code === "ENOENT"
      ? "missing" as const
      : "unreadable" as const;
  }
}

async function storageItem(id: string, label: string, targetPath: string, required: boolean): Promise<ProductionHealthItem> {
  const status = await pathAccessStatus(targetPath);
  if (status === "readable") {
    return item(id, label, "pass", "目录存在且当前进程可读。", targetPath);
  }
  return item(
    id,
    label,
    required ? "warning" : "info",
    status === "missing" ? "目录不存在或当前环境无法访问。" : "目录存在性无法确认或当前进程不可读。",
    targetPath
  );
}

async function buildDatabaseGroup(): Promise<ProductionHealthGroup> {
  const items: ProductionHealthItem[] = [
    envItem("DATABASE_URL", true)
  ];

  try {
    await prisma.$queryRaw`SELECT 1`;
    items.push(item("db-query", "Prisma 轻量查询", "pass", "SELECT 1 执行成功。"));
  } catch (error) {
    items.push(item("db-query", "Prisma 轻量查询", "fail", "数据库查询失败，页面已安全捕获。", sanitizeError(error)));
  }

  try {
    const [users, products, posts, contactMessages] = await Promise.all([
      prisma.user.count(),
      prisma.product.count(),
      prisma.blogPost.count(),
      prisma.contactMessage.count()
    ]);
    items.push(item("db-core-tables", "核心表读取", "pass", "核心表可读取。", `users=${users}; products=${products}; blogPosts=${posts}; contactMessages=${contactMessages}`));
  } catch (error) {
    items.push(item("db-core-tables", "核心表读取", "fail", "核心表读取失败。", sanitizeError(error)));
  }

  return {
    id: "database",
    title: "数据库",
    description: "只执行轻量只读查询，不写入数据。",
    items
  };
}

async function buildStorageGroup(): Promise<ProductionHealthGroup> {
  const uploadBaseDir = getUploadBaseDir();
  const items = await Promise.all([
    storageItem("storage-upload-root", "上传根目录", uploadBaseDir, true),
    storageItem("storage-products", "产品图片目录", path.join(uploadBaseDir, "uploads", "products"), true),
    storageItem("storage-media", "媒体库目录", path.join(uploadBaseDir, "uploads", "media"), true),
    storageItem("storage-blog", "Blog 图片目录", path.join(uploadBaseDir, "uploads", "blog"), false),
    storageItem("storage-contact", "Contact 附件目录", path.join(uploadBaseDir, "uploads", "contact"), false),
    storageItem("storage-payment-proofs", "付款凭证目录", path.join(uploadBaseDir, "uploads", "payment-proofs"), false),
    storageItem("storage-digital-files", "数字产品私有目录", path.join(uploadBaseDir, "private", "digital-files"), false),
    storageItem("storage-temp", "临时上传目录", path.join(uploadBaseDir, "tmp"), false)
  ]);

  return {
    id: "storage",
    title: "文件存储",
    description: "只检查目录是否可读，不创建目录、不 chmod、不写测试文件。",
    items
  };
}

async function buildVersionGroup(): Promise<ProductionHealthGroup> {
  const [packageVersion, commitHash] = await Promise.all([readPackageVersion(), readGitCommitHash()]);
  const uptimeSeconds = Math.max(0, Math.floor(process.uptime()));

  return {
    id: "version",
    title: "系统版本",
    description: "读取当前运行环境，不执行 git 或 shell 命令。",
    items: [
      item("node-env", "当前运行模式", process.env.NODE_ENV === "production" ? "pass" : "info", process.env.NODE_ENV || "unknown"),
      item("package-version", "package.json version", packageVersion === "unknown" ? "info" : "pass", packageVersion),
      item("commit-hash", "当前 commit hash", commitHash === "unknown" ? "info" : "pass", commitHash),
      item("process-uptime", "当前进程运行时间", "info", `${uptimeSeconds}s`, `Booted at ${bootedAt.toISOString()}`)
    ]
  };
}

function buildEnvGroup({
  cartEnabled,
  aiEnabled,
  aiSavedConfigReady,
  telegramEnabled,
  telegramSavedConfigReady,
  smtpEnabled,
  smtpSavedConfigReady,
  gmailEnabled,
  gmailSavedConfigReady,
  emailProvider,
  stripeEnabled,
  stripeSavedConfigReady,
  paypalEnabled,
  paypalSavedConfigReady,
  indexNowEnabled,
  indexNowSavedConfigReady
}: {
  cartEnabled: boolean;
  aiEnabled: boolean;
  aiSavedConfigReady: boolean;
  telegramEnabled: boolean;
  telegramSavedConfigReady: boolean;
  smtpEnabled: boolean;
  smtpSavedConfigReady: boolean;
  gmailEnabled: boolean;
  gmailSavedConfigReady: boolean;
  emailProvider: "disabled" | "smtp" | "gmail_api";
  stripeEnabled: boolean;
  stripeSavedConfigReady: boolean;
  paypalEnabled: boolean;
  paypalSavedConfigReady: boolean;
  indexNowEnabled: boolean;
  indexNowSavedConfigReady: boolean;
}): ProductionHealthGroup {
  return {
    id: "environment",
    title: "环境变量与配置来源",
    description: "核心运行变量直接读取进程环境；功能型密钥可来自后台加密配置或环境变量，页面不会显示真实值。",
    items: [
      envItem("DATABASE_URL", true),
      hasEnv("AUTH_SECRET") || hasEnv("NEXTAUTH_SECRET")
        ? item("env-auth-secret", "AUTH_SECRET / NEXTAUTH_SECRET", "pass", "至少一个 Auth secret 已配置。", "只检查是否存在，不显示真实值。")
        : item("env-auth-secret", "AUTH_SECRET / NEXTAUTH_SECRET", "fail", "未配置 Auth secret，生产环境需要补齐。", "只检查是否存在，不显示真实值。"),
      hasEnv("AUTH_URL") || hasEnv("NEXTAUTH_URL")
        ? item("env-auth-url", "AUTH_URL / NEXTAUTH_URL", "pass", "至少一个 Auth URL 已配置。", "只检查是否存在，不显示真实值。")
        : item("env-auth-url", "AUTH_URL / NEXTAUTH_URL", "warning", "建议生产环境配置站点 Auth URL。", "只检查是否存在，不显示真实值。"),
      envItem("UPLOAD_BASE_DIR", false),
      configSourceItem({
        id: "config-deepseek",
        label: "DeepSeek API Key",
        featureEnabled: aiEnabled,
        envNames: ["DEEPSEEK_API_KEY"],
        savedConfigReady: aiSavedConfigReady,
        savedConfigLabel: "AI 内容生成设置",
        actionHref: "/admin/settings/ai-content"
      }),
      configSourceItem({
        id: "config-telegram",
        label: "Telegram Bot Token / Chat ID",
        featureEnabled: telegramEnabled,
        envNames: ["TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID"],
        savedConfigReady: telegramSavedConfigReady,
        savedConfigLabel: "Telegram 通知设置",
        actionHref: "/admin/notifications/telegram"
      }),
      configSourceItem({
        id: "config-smtp",
        label: "SMTP 凭据",
        featureEnabled: smtpEnabled && emailProvider === "smtp",
        envNames: ["SMTP_HOST", "SMTP_USER", "SMTP_PASS"],
        savedConfigReady: smtpSavedConfigReady,
        savedConfigLabel: "SMTP 通知设置",
        actionHref: "/admin/notifications/smtp"
      }),
      configSourceItem({
        id: "config-gmail",
        label: "Gmail API 凭据",
        featureEnabled: gmailEnabled && emailProvider === "gmail_api",
        envNames: ["GMAIL_CLIENT_ID", "GMAIL_CLIENT_SECRET", "GMAIL_REFRESH_TOKEN"],
        savedConfigReady: gmailSavedConfigReady,
        savedConfigLabel: "Gmail API 通知设置",
        actionHref: "/admin/notifications/gmail"
      }),
      configSourceItem({
        id: "config-stripe",
        label: "Stripe Key",
        featureEnabled: cartEnabled && stripeEnabled,
        envNames: ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY"],
        savedConfigReady: stripeSavedConfigReady,
        savedConfigLabel: "Stripe 支付设置",
        actionHref: "/admin/payments/stripe"
      }),
      configSourceItem({
        id: "config-paypal",
        label: "PayPal Client",
        featureEnabled: cartEnabled && paypalEnabled,
        envNames: ["PAYPAL_CLIENT_ID", "PAYPAL_CLIENT_SECRET"],
        savedConfigReady: paypalSavedConfigReady,
        savedConfigLabel: "PayPal 支付设置",
        actionHref: "/admin/payments/paypal"
      }),
      configSourceItem({
        id: "config-indexnow",
        label: "IndexNow Key",
        featureEnabled: indexNowEnabled,
        envNames: ["INDEXNOW_KEY"],
        savedConfigReady: indexNowSavedConfigReady,
        savedConfigLabel: "搜索引擎提交设置",
        actionHref: "/admin/seo/search-engines"
      }),
      hasEnv("SITE_URL") || hasEnv("NEXT_PUBLIC_SITE_URL")
        ? item("env-site-url", "SITE_URL / NEXT_PUBLIC_SITE_URL", "pass", "至少一个站点 URL 已配置。", "只检查是否存在，不显示真实值。")
        : item("env-site-url", "SITE_URL / NEXT_PUBLIC_SITE_URL", "warning", "建议配置站点 URL，便于 metadata、sitemap 和外部提交使用。")
    ]
  };
}

export async function getProductionHealthReport(): Promise<ProductionHealthReport> {
  const [
    versionGroup,
    databaseGroup,
    storageGroup,
    siteSettings,
    contactSettings,
    cartSettings,
    paymentSettings,
    notificationSettings,
    aiSettings,
    seoSettings,
    searchSettings,
    cookieSettings,
    policyPages
  ] = await Promise.all([
    buildVersionGroup(),
    buildDatabaseGroup(),
    buildStorageGroup(),
    getSiteSettings(),
    getContactSettings(),
    getCartSettings(),
    getPaymentSettings(),
    getNotificationSettings(),
    getAiLocalizationSettings(),
    getSeoSettings(),
    getSearchEngineSubmissionSettings(),
    getCookieConsentSettings(),
    getPublishedPolicySitemapPages()
  ]);
  const publishedPolicyKeys = new Set(policyPages.map((page) => page.key));

  const publicPayment = toPublicPaymentSettings(paymentSettings);
  const publicNotifications = toPublicNotificationSettings(notificationSettings);
  const publicAi = toPublicAiLocalizationSettings(aiSettings);
  const stripeReady = publicPayment.stripe.enabled && publicPayment.stripe.publishableKey && publicPayment.stripe.hasSecretKey;
  const paypalReady = publicPayment.paypal.enabled && publicPayment.paypal.clientId && publicPayment.paypal.hasClientSecret;
  const manualReady =
    (publicPayment.alipay.enabled && publicPayment.alipay.mode === "manual_qr" && publicPayment.alipay.qrCodeUrl) ||
    (publicPayment.wechatPay.enabled && publicPayment.wechatPay.mode === "manual_qr" && publicPayment.wechatPay.qrCodeUrl);
  const hasPayment = Boolean(stripeReady || paypalReady || manualReady);
  const telegramReady = publicNotifications.telegramEnabled && publicNotifications.hasTelegramBotToken && Boolean(publicNotifications.telegramChatId);
  const smtpReady = publicNotifications.emailEnabled && publicNotifications.emailProvider === "smtp" && Boolean(publicNotifications.smtpHost && publicNotifications.smtpUser && publicNotifications.hasSmtpPassword);
  const gmailReady = publicNotifications.emailEnabled && publicNotifications.emailProvider === "gmail_api" && Boolean(publicNotifications.gmailClientId && publicNotifications.hasGmailClientSecret && publicNotifications.hasGmailRefreshToken && publicNotifications.gmailSenderEmail);
  const hasNotificationChannel = Boolean(telegramReady || smtpReady || gmailReady);
  const contactUsable = contactSettings.formEnabled || Boolean(contactSettings.contactEmail || siteSettings.footerSettings.contactEmail || contactSettings.whatsapp || contactSettings.whatsappNumber);
  const siteUrl = normalizeSiteUrl(seoSettings.siteUrl || process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL);

  const environmentGroup = buildEnvGroup({
    cartEnabled: cartSettings.enabled,
    aiEnabled: publicAi.deepseek.enabled,
    aiSavedConfigReady: publicAi.deepseek.hasApiKey,
    telegramEnabled: publicNotifications.telegramEnabled,
    telegramSavedConfigReady: telegramReady,
    smtpEnabled: publicNotifications.emailEnabled && publicNotifications.emailProvider === "smtp",
    smtpSavedConfigReady: smtpReady,
    gmailEnabled: publicNotifications.emailEnabled && publicNotifications.emailProvider === "gmail_api",
    gmailSavedConfigReady: gmailReady,
    emailProvider: publicNotifications.emailProvider,
    stripeEnabled: publicPayment.stripe.enabled,
    stripeSavedConfigReady: Boolean(stripeReady),
    paypalEnabled: publicPayment.paypal.enabled,
    paypalSavedConfigReady: Boolean(paypalReady),
    indexNowEnabled: searchSettings.indexNow.enabled,
    indexNowSavedConfigReady: Boolean(searchSettings.indexNow.key)
  });

  let adminCount = 0;
  let auditLogCount = 0;
  try {
    [adminCount, auditLogCount] = await Promise.all([
      prisma.user.count({ where: { role: "super_admin", status: "active" } }),
      prisma.auditLog.count()
    ]);
  } catch {
    adminCount = 0;
    auditLogCount = 0;
  }

  const groups: ProductionHealthGroup[] = [
    versionGroup,
    databaseGroup,
    storageGroup,
    environmentGroup,
    {
      id: "notifications",
      title: "通知通道",
      description: "只读检查配置完整度，不发送任何测试消息。",
      items: [
        telegramReady
          ? item("telegram", "Telegram", "pass", "已启用且配置完整。", undefined, "/admin/notifications/telegram")
          : publicNotifications.telegramEnabled
            ? item("telegram", "Telegram", "warning", "已启用但配置不完整。", undefined, "/admin/notifications/telegram")
            : item("telegram", "Telegram", "info", "未启用。", undefined, "/admin/notifications/telegram"),
        smtpReady
          ? item("smtp", "SMTP", "pass", "已启用且配置完整。", undefined, "/admin/notifications/smtp")
          : publicNotifications.emailEnabled && publicNotifications.emailProvider === "smtp"
            ? item("smtp", "SMTP", "warning", "已启用但配置不完整。", undefined, "/admin/notifications/smtp")
            : item("smtp", "SMTP", "info", "未启用。", undefined, "/admin/notifications/smtp"),
        gmailReady
          ? item("gmail", "Gmail API", "pass", "已启用且配置完整。", undefined, "/admin/notifications/gmail")
          : publicNotifications.emailEnabled && publicNotifications.emailProvider === "gmail_api"
            ? item("gmail", "Gmail API", "warning", "已启用但配置不完整。", undefined, "/admin/notifications/gmail")
            : item("gmail", "Gmail API", "info", "未启用。", undefined, "/admin/notifications/gmail"),
        hasNotificationChannel
          ? item("notification-channel", "外部通知渠道", "pass", "至少一种外部通知渠道可用。", undefined, "/admin/notifications")
          : item("notification-channel", "外部通知渠道", "warning", "没有可用外部通知渠道；管理员需要主动查看后台。", undefined, "/admin/notifications"),
        publicNotifications.emailNotifyNewContactMessage || publicNotifications.notifyNewContactMessage
          ? item("lead-notification-event", "访客留言通知事件", "pass", "新留言通知事件已开启。", undefined, "/admin/notifications/events")
          : item("lead-notification-event", "访客留言通知事件", "warning", "新留言通知事件未开启。", undefined, "/admin/notifications/events")
      ]
    },
    {
      id: "ai-seo",
      title: "AI 与 SEO 服务",
      description: "只检查配置，不调用 DeepSeek、IndexNow 或公网 URL。",
      items: [
        publicAi.deepseek.enabled
          ? publicAi.deepseek.hasApiKey
            ? item("deepseek", "DeepSeek AI 内容生成", "pass", "已启用且 API Key 已配置。", undefined, "/admin/settings/ai-content")
            : item("deepseek", "DeepSeek AI 内容生成", "warning", "已启用但 API Key 未配置。", undefined, "/admin/settings/ai-content")
          : item("deepseek", "DeepSeek AI 内容生成", "info", "未启用；API Key 缺失不会作为故障。", undefined, "/admin/settings/ai-content"),
        searchSettings.indexNow.enabled
          ? searchSettings.indexNow.key
            ? item("indexnow", "IndexNow", "pass", "已启用且 key 已配置。", undefined, "/admin/seo/search-engines")
            : item("indexnow", "IndexNow", "warning", "已启用但 key 未配置。", undefined, "/admin/seo/search-engines")
          : item("indexnow", "IndexNow", "info", "未启用；不会主动提交 URL。", undefined, "/admin/seo/search-engines"),
        siteUrl
          ? item("site-url", "Site URL", "pass", "Site URL 可解析。", siteUrl, "/admin/seo")
          : item("site-url", "Site URL", "warning", "Site URL 未配置或格式无效。", undefined, "/admin/seo"),
        seoSettings.sitemap.enabled ? item("sitemap", "sitemap 路由", "pass", "sitemap.xml 配置已启用。", "/sitemap.xml", "/admin/seo") : item("sitemap", "sitemap 路由", "warning", "sitemap.xml 配置未启用。", undefined, "/admin/seo"),
        seoSettings.robots.enabled ? item("robots", "robots 路由", "pass", "robots.txt 配置已启用。", "/robots.txt", "/admin/seo") : item("robots", "robots 路由", "warning", "robots.txt 配置未启用。", undefined, "/admin/seo"),
        seoSettings.defaultTitle ? item("default-seo-title", "默认 SEO Title", "pass", "已配置。", undefined, "/admin/seo") : item("default-seo-title", "默认 SEO Title", "warning", "未配置。", undefined, "/admin/seo"),
        seoSettings.defaultDescription ? item("default-seo-description", "默认 Meta Description", "pass", "已配置。", undefined, "/admin/seo") : item("default-seo-description", "默认 Meta Description", "warning", "未配置。", undefined, "/admin/seo"),
        seoSettings.defaultOgImage ? item("default-og-image", "默认 OG Image", "pass", "已配置。", undefined, "/admin/seo") : item("default-og-image", "默认 OG Image", "info", "未配置；社交分享可能使用页面级图片或无图。", undefined, "/admin/seo")
      ]
    },
    {
      id: "checkout",
      title: "支付与结账",
      description: "只读检查购物车和支付配置，不发起测试支付。",
      items: [
        cartSettings.enabled ? item("cart-enabled", "购物车", "pass", "已启用。", undefined, "/admin/cart-settings") : item("cart-enabled", "购物车", "info", "未启用；当前更适合展示/询盘模式。", undefined, "/admin/cart-settings"),
        hasPayment
          ? item("payment-ready", "支付方式", "pass", "至少一种支付方式配置完整。", undefined, "/admin/payments")
          : cartSettings.enabled
            ? item("payment-ready", "支付方式", "fail", "购物车已启用，但没有完整支付方式。", undefined, "/admin/payments")
            : item("payment-ready", "支付方式", "info", "购物车关闭，支付缺失不作为故障。", undefined, "/admin/payments"),
        publicPayment.stripe.enabled ? (stripeReady ? item("stripe", "Stripe", "pass", "已启用且 key 完整。", undefined, "/admin/payments/stripe") : item("stripe", "Stripe", "warning", "已启用但 key 不完整。", undefined, "/admin/payments/stripe")) : item("stripe", "Stripe", "info", "未启用。", undefined, "/admin/payments/stripe"),
        publicPayment.paypal.enabled ? (paypalReady ? item("paypal", "PayPal", "pass", "已启用且 client 配置完整。", undefined, "/admin/payments/paypal") : item("paypal", "PayPal", "warning", "已启用但 client 配置不完整。", undefined, "/admin/payments/paypal")) : item("paypal", "PayPal", "info", "未启用。", undefined, "/admin/payments/paypal"),
        !cartSettings.enabled && contactUsable
          ? item("inquiry-fallback", "询盘转化入口", "pass", "购物车关闭时仍有 Contact / Inquiry 入口。", undefined, "/admin/content/contact-us")
          : !cartSettings.enabled
            ? item("inquiry-fallback", "询盘转化入口", "warning", "购物车关闭且联系方式不足。", undefined, "/admin/content/contact-us")
            : item("inquiry-fallback", "询盘转化入口", "skipped", "购物车已启用，此项跳过。", undefined, "/admin/content/contact-us")
      ]
    },
    {
      id: "security",
      title: "安全与权限",
      description: "只读检查账号、合规和审计能力，不显示敏感信息。",
      items: [
        adminCount > 0 ? item("super-admin", "active super_admin", "pass", `${adminCount} 个 active super_admin。`, undefined, "/admin/users") : item("super-admin", "active super_admin", "fail", "没有检测到 active super_admin。", undefined, "/admin/users"),
        hasEnv("AUTH_SECRET") || hasEnv("NEXTAUTH_SECRET") ? item("auth-secret", "Auth secret", "pass", "已配置。", "只检查是否存在，不显示真实值。") : item("auth-secret", "Auth secret", "fail", "未配置。", "只检查是否存在，不显示真实值。"),
        item("audit-log", "Audit Log", auditLogCount > 0 ? "pass" : "info", auditLogCount > 0 ? `${auditLogCount} 条记录可读取。` : "功能可用，但当前没有记录或数据库不可读。", undefined, "/admin/audit-logs"),
        cookieSettings.enabled ? item("cookie-consent", "Cookie Consent", "pass", "已启用。", undefined, "/admin/content/legal/cookie-consent") : item("cookie-consent", "Cookie Consent", "warning", "未启用；如使用非必要 Cookie，建议启用。", undefined, "/admin/content/legal/cookie-consent"),
        publishedPolicyKeys.has("privacy-policy") && publishedPolicyKeys.has("cookie-policy") ? item("legal-pages", "法律政策页面", "pass", "隐私政策和 Cookie 政策已发布。", undefined, "/admin/content/legal") : item("legal-pages", "法律政策页面", "warning", "隐私政策或 Cookie 政策尚未发布。", undefined, "/admin/content/legal"),
        contactUsable ? item("basic-contact", "基础联系方式", "pass", "至少一种联系方式可用。", undefined, "/admin/content/contact-us") : item("basic-contact", "基础联系方式", "warning", "联系方式不足。", undefined, "/admin/content/contact-us")
      ]
    },
    {
      id: "backup",
      title: "备份与恢复建议",
      description: "第一版只做 readiness 提示，不执行备份或恢复。",
      items: [
        item("db-backup", "数据库备份", "info", "建议配置自动数据库备份；本页面不会执行 mysqldump。"),
        item("upload-backup", "上传目录备份", "info", "建议备份媒体、Contact 附件、付款凭证和私有数字文件。"),
        item("pre-update-backup", "客户站更新前备份", "info", "客户站更新前建议先备份数据库和上传目录。"),
        item("restore-drill", "恢复演练", "info", "建议定期在非生产环境演练恢复流程。")
      ]
    }
  ];

  const allItems = groups.flatMap((group) => group.items);
  return {
    summary: {
      total: allItems.length,
      pass: allItems.filter((entry) => entry.status === "pass").length,
      warning: allItems.filter((entry) => entry.status === "warning").length,
      fail: allItems.filter((entry) => entry.status === "fail").length,
      info: allItems.filter((entry) => entry.status === "info").length,
      skipped: allItems.filter((entry) => entry.status === "skipped").length
    },
    groups
  };
}
