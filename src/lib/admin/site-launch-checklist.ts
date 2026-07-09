import "server-only";

import { routing, type Locale } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";
import { getPublishedPolicySitemapPages } from "@/lib/content/policies";
import { getSearchEngineSubmissionSettings } from "@/lib/seo/search-engine-submission-settings";
import { getSeoSettings } from "@/lib/seo/seo-settings";
import { getAboutPageSettings } from "@/lib/settings/about-settings";
import { getCartSettings } from "@/lib/settings/cart-settings";
import { getContactSettings } from "@/lib/settings/contact-settings";
import { getCookieConsentSettings } from "@/lib/settings/cookie-consent-settings";
import { getCurrencySettings } from "@/lib/settings/currency-settings";
import { getGoogleIntegrationsSettings } from "@/lib/settings/google-integrations-settings";
import { getLegalPagesSettings } from "@/lib/settings/legal-pages-settings";
import { getNotificationSettings, toPublicNotificationSettings } from "@/lib/settings/notification-settings";
import { getPaymentSettings, toPublicPaymentSettings } from "@/lib/settings/payment-settings";
import { getSiteLanguageSettings } from "@/lib/settings/site-language-settings";
import { getSiteSettings } from "@/lib/settings/site-settings";

export type LaunchChecklistItemStatus = "passed" | "warning" | "failed" | "skipped";
export type LaunchChecklistSeverity = "blocker" | "warning" | "info";
export type LaunchChecklistOverallStatus = "ready" | "needs_attention" | "not_ready";

export type LaunchChecklistItem = {
  id: string;
  label: string;
  status: LaunchChecklistItemStatus;
  severity: LaunchChecklistSeverity;
  details?: string;
  suggestion?: string;
  href?: string;
  actionLabel?: string;
};

export type LaunchChecklistGroup = {
  id: string;
  label: string;
  description?: string;
  items: LaunchChecklistItem[];
};

export type SiteLaunchChecklist = {
  overallStatus: LaunchChecklistOverallStatus;
  summary: {
    blockers: number;
    warnings: number;
    passed: number;
    skipped: number;
    total: number;
  };
  groups: LaunchChecklistGroup[];
};

function hasText(value: string | null | undefined) {
  return Boolean(value?.trim());
}

function item(
  id: string,
  label: string,
  status: LaunchChecklistItemStatus,
  severity: LaunchChecklistSeverity,
  details?: string,
  suggestion?: string,
  href?: string,
  actionLabel = "去设置"
): LaunchChecklistItem {
  return { id, label, status, severity, details, suggestion, href, actionLabel };
}

function hasConfiguredLegalContent(content: Record<Locale, string>, enabledLocales: Locale[]) {
  return enabledLocales.some((locale) => (content[locale] || content.en || "").trim().length >= 120);
}

async function getProductCounts() {
  try {
    const [total, active] = await Promise.all([
      prisma.product.count({ where: { deletedAt: null } }),
      prisma.product.count({ where: { deletedAt: null, status: "ACTIVE" } })
    ]);
    return { total, active, available: true };
  } catch {
    return { total: 0, active: 0, available: false };
  }
}

export async function getSiteLaunchChecklist(): Promise<SiteLaunchChecklist> {
  const [
    siteSettings,
    languageSettings,
    seoSettings,
    searchSettings,
    googleSettings,
    contactSettings,
    legalSettings,
    policyPages,
    aboutSettings,
    cookieSettings,
    cartSettings,
    paymentSettings,
    currencySettings,
    notificationSettings,
    productCounts
  ] = await Promise.all([
    getSiteSettings(),
    getSiteLanguageSettings(),
    getSeoSettings(),
    getSearchEngineSubmissionSettings(),
    getGoogleIntegrationsSettings(),
    getContactSettings(),
    getLegalPagesSettings(),
    getPublishedPolicySitemapPages(),
    getAboutPageSettings(),
    getCookieConsentSettings(),
    getCartSettings(),
    getPaymentSettings(),
    getCurrencySettings(),
    getNotificationSettings(),
    getProductCounts()
  ]);

  const publicPayment = toPublicPaymentSettings(paymentSettings);
  const publicNotifications = toPublicNotificationSettings(notificationSettings);
  const enabledLocales = languageSettings.enabledLocales;
  const legalPolicyKeys = new Set(policyPages.map((page) => page.key));
  const hasStripe = publicPayment.stripe.enabled && publicPayment.stripe.publishableKey && publicPayment.stripe.hasSecretKey;
  const hasPaypal = publicPayment.paypal.enabled && publicPayment.paypal.clientId && publicPayment.paypal.hasClientSecret;
  const hasManualPayment =
    (publicPayment.alipay.enabled && publicPayment.alipay.mode === "manual_qr" && publicPayment.alipay.qrCodeUrl) ||
    (publicPayment.wechatPay.enabled && publicPayment.wechatPay.mode === "manual_qr" && publicPayment.wechatPay.qrCodeUrl);
  const hasAnyPayment = Boolean(hasStripe || hasPaypal || hasManualPayment);
  const telegramReady = publicNotifications.telegramEnabled && publicNotifications.hasTelegramBotToken && hasText(publicNotifications.telegramChatId);
  const smtpReady =
    publicNotifications.emailEnabled &&
    publicNotifications.emailProvider === "smtp" &&
    hasText(publicNotifications.smtpHost) &&
    hasText(publicNotifications.smtpUser) &&
    publicNotifications.hasSmtpPassword;
  const gmailReady =
    publicNotifications.emailEnabled &&
    publicNotifications.emailProvider === "gmail_api" &&
    hasText(publicNotifications.gmailClientId) &&
    publicNotifications.hasGmailClientSecret &&
    publicNotifications.hasGmailRefreshToken &&
    hasText(publicNotifications.gmailSenderEmail);
  const hasAdminNotificationChannel = Boolean(telegramReady || smtpReady || gmailReady);
  const hasSearchVerification = Boolean(
    googleSettings.searchConsole.verificationCode ||
    searchSettings.verification.bing ||
    searchSettings.verification.yandex ||
    searchSettings.verification.baidu
  );
  const aboutDefault = aboutSettings ? aboutSettings.locales[aboutSettings.defaultLocale] || aboutSettings.locales.en : null;

  const groups: LaunchChecklistGroup[] = [
    {
      id: "site",
      label: "基础站点信息",
      description: "站点品牌、首页和基础展示信息。",
      items: [
        hasText(siteSettings.frontendSiteName)
          ? item("site-name", "站点名称已设置", "passed", "info", siteSettings.frontendSiteName, undefined, "/admin/settings/site")
          : item("site-name", "站点名称缺失", "failed", "blocker", undefined, "请先填写前台站点名称。", "/admin/settings/site"),
        hasText(siteSettings.footerSettings.companyName)
          ? item("brand-name", "品牌 / 公司名称已设置", "passed", "info", siteSettings.footerSettings.companyName, undefined, "/admin/settings/site")
          : item("brand-name", "品牌 / 公司名称缺失", "warning", "warning", undefined, "建议填写 Footer company name，增强可信度。", "/admin/settings/site"),
        siteSettings.headerBranding.desktopLogoUrl || siteSettings.headerBranding.mobileLogoUrl
          ? item("logo", "Logo 已上传", "passed", "info", undefined, undefined, "/admin/settings/header")
          : item("logo", "Logo 未上传", "warning", "warning", undefined, "建议上传桌面端和移动端 Logo。", "/admin/settings/header"),
        siteSettings.headerBranding.faviconUrl
          ? item("favicon", "Favicon 已设置", "passed", "info", undefined, undefined, "/admin/settings/header")
          : item("favicon", "Favicon 未设置", "warning", "warning", undefined, "建议设置 favicon，提升浏览器标签识别度。", "/admin/settings/header"),
        hasText(siteSettings.homeSeoSettings.title)
          ? item("home-title", "首页标题已设置", "passed", "info", siteSettings.homeSeoSettings.title, undefined, "/admin/settings/home")
          : item("home-title", "首页标题缺失", "warning", "warning", undefined, "建议填写首页标题或 Hero 标题。", "/admin/settings/home"),
        currencySettings.defaultCurrency
          ? item("currency", "默认货币已设置", "passed", "info", currencySettings.defaultCurrency, undefined, "/admin/settings/currency")
          : item("currency", "默认货币缺失", "warning", "warning", undefined, "请检查货币与汇率设置。", "/admin/settings/currency")
      ]
    },
    {
      id: "languages",
      label: "语言设置",
      description: "前台入口、sitemap 和 hreflang 使用的语言范围。",
      items: [
        enabledLocales.length
          ? item("enabled-locales", "已启用至少一种语言", "passed", "info", enabledLocales.join(", "), undefined, "/admin/settings/languages")
          : item("enabled-locales", "没有启用语言", "failed", "blocker", undefined, "请至少启用一种内置语言。", "/admin/settings/languages"),
        languageSettings.defaultLocale
          ? item("default-locale", "默认语言已设置", "passed", "info", languageSettings.defaultLocale, undefined, "/admin/settings/languages")
          : item("default-locale", "默认语言缺失", "failed", "blocker", undefined, "请选择默认语言。", "/admin/settings/languages"),
        enabledLocales.includes(languageSettings.defaultLocale)
          ? item("default-enabled", "默认语言包含在启用语言中", "passed", "info", undefined, undefined, "/admin/settings/languages")
          : item("default-enabled", "默认语言未启用", "failed", "blocker", undefined, "默认语言必须同时处于启用状态。", "/admin/settings/languages"),
        enabledLocales.every((locale) => routing.locales.includes(locale))
          ? item("valid-locales", "启用语言均为内置语言", "passed", "info", undefined, undefined, "/admin/settings/languages")
          : item("valid-locales", "启用语言包含非法值", "failed", "blocker", undefined, "请保存语言设置以清理非法 locale。", "/admin/settings/languages"),
        enabledLocales.length === 1
          ? item("single-locale", "当前为单语言站点", "passed", "info", "语言选择器会自动隐藏。", undefined, "/admin/settings/languages")
          : item("multi-locale", "当前为多语言站点", "passed", "info", `${enabledLocales.length} languages enabled.`, undefined, "/admin/settings/languages"),
        enabledLocales.includes("ar")
          ? item("rtl", "已启用 RTL 语言", "passed", "info", "Arabic 使用 rtl direction。", undefined, "/admin/settings/languages")
          : item("rtl", "未启用 RTL 语言", "skipped", "info", "当前无需 RTL 检查。", undefined, "/admin/settings/languages")
      ]
    },
    {
      id: "seo",
      label: "SEO 基础设置",
      description: "首页 SEO、sitemap、robots、IndexNow 与搜索引擎验证。",
      items: [
        hasText(seoSettings.defaultTitle) || hasText(siteSettings.homeSeoSettings.title)
          ? item("seo-title", "首页 SEO title 已设置", "passed", "info", seoSettings.defaultTitle || siteSettings.homeSeoSettings.title, undefined, "/admin/seo")
          : item("seo-title", "首页 SEO title 缺失", "warning", "warning", undefined, "建议填写默认 SEO title。", "/admin/seo"),
        hasText(seoSettings.defaultDescription) || hasText(siteSettings.homeSeoSettings.description)
          ? item("seo-description", "首页 meta description 已设置", "passed", "info", undefined, undefined, "/admin/seo")
          : item("seo-description", "首页 meta description 缺失", "warning", "warning", undefined, "建议填写默认 SEO description。", "/admin/seo"),
        seoSettings.defaultOgImage
          ? item("og-image", "默认 OG image 已设置", "passed", "info", undefined, undefined, "/admin/seo")
          : item("og-image", "默认 OG image 缺失", "warning", "warning", undefined, "建议设置社交分享默认图。", "/admin/seo"),
        seoSettings.sitemap.enabled
          ? item("sitemap", "sitemap.xml 已启用", "passed", "info", "/sitemap.xml", undefined, "/admin/seo")
          : item("sitemap", "sitemap.xml 当前关闭", "warning", "warning", undefined, "建议启用 sitemap。", "/admin/seo"),
        seoSettings.robots.enabled
          ? item("robots", "robots.txt 已启用", "passed", "info", "/robots.txt", undefined, "/admin/seo")
          : item("robots", "robots.txt 当前关闭", "warning", "warning", undefined, "建议启用 robots.txt。", "/admin/seo"),
        !searchSettings.indexNow.enabled
          ? item("indexnow", "IndexNow 未启用", "warning", "warning", undefined, "建议上线后配置 IndexNow，加快 URL 通知。", "/admin/seo/search-engines")
          : searchSettings.indexNow.key
            ? item("indexnow", "IndexNow 已启用且 key 已配置", "passed", "info", "Key is configured.", undefined, "/admin/seo/search-engines")
            : item("indexnow", "IndexNow 已启用但 key 缺失", "warning", "warning", undefined, "请生成或填写 IndexNow key。", "/admin/seo/search-engines"),
        hasSearchVerification
          ? item("verification", "至少一个搜索引擎验证码已配置", "passed", "info", undefined, undefined, "/admin/seo/search-engines")
          : item("verification", "搜索引擎验证码未配置", "warning", "warning", undefined, "建议配置 Google 或 Bing 验证码。", "/admin/seo/search-engines"),
        item("live-checks", "SEO Live Checks 可用", "skipped", "info", "本页面不会自动运行 live check。", "需要时请手动进入 SEO 检查页运行。", "/admin/seo/check")
      ]
    },
    {
      id: "contact",
      label: "联系方式",
      description: "访客咨询入口和管理员触达能力。",
      items: [
        hasText(contactSettings.contactEmail) || hasText(siteSettings.footerSettings.contactEmail)
          ? item("contact-email", "联系邮箱已设置", "passed", "info", contactSettings.contactEmail || siteSettings.footerSettings.contactEmail, undefined, "/admin/content/contact-us")
          : item("contact-email", "联系邮箱缺失", "failed", "blocker", undefined, "请填写 Contact email，方便访客联系。", "/admin/content/contact-us"),
        hasText(contactSettings.phoneNumber) || hasText(contactSettings.phone) || hasText(siteSettings.footerSettings.phone)
          ? item("phone", "联系电话已设置", "passed", "info", undefined, undefined, "/admin/content/contact-us")
          : item("phone", "联系电话缺失", "warning", "warning", undefined, "建议填写电话，提升可信度。", "/admin/content/contact-us"),
        hasText(contactSettings.whatsappNumber) || hasText(contactSettings.whatsapp)
          ? item("whatsapp", "WhatsApp 已设置", "passed", "info", undefined, undefined, "/admin/content/contact-us")
          : item("whatsapp", "WhatsApp 未设置", "warning", "warning", undefined, "外贸站建议配置 WhatsApp。", "/admin/content/contact-us"),
        hasText(contactSettings.wechatQrUrl) || hasText(contactSettings.wechatId)
          ? item("wechat", "微信联系方式已设置", "passed", "info", undefined, undefined, "/admin/content/contact-us")
          : item("wechat", "微信联系方式未设置", "skipped", "info", "如面向中文客户可补充。", undefined, "/admin/content/contact-us"),
        contactSettings.formEnabled
          ? item("contact-form", "Contact form 已启用", "passed", "info", undefined, undefined, "/admin/content/contact-us")
          : item("contact-form", "Contact form 已关闭", "warning", "warning", undefined, "建议启用联系表单。", "/admin/content/contact-us"),
        hasAdminNotificationChannel
          ? item("contact-notification", "至少一个通知渠道可用", "passed", "info", undefined, undefined, "/admin/notifications")
          : item("contact-notification", "未配置管理员通知渠道", "warning", "warning", undefined, "建议配置 Telegram、SMTP 或 Gmail API。", "/admin/notifications")
      ]
    },
    {
      id: "legal",
      label: "法务与信任页面",
      description: "隐私、Cookie、条款、About 和 Contact 页面可信度。",
      items: [
        legalSettings.enabled && legalSettings.privacyPolicy.enabled && hasConfiguredLegalContent(legalSettings.privacyPolicy.content, enabledLocales)
          ? item("privacy", "Privacy Policy 已配置", "passed", "info", undefined, undefined, "/admin/settings/legal-pages")
          : item("privacy", "Privacy Policy 缺失或内容过短", "failed", "blocker", undefined, "请补齐隐私政策内容。", "/admin/settings/legal-pages"),
        legalSettings.enabled && legalSettings.cookiePolicy.enabled && hasConfiguredLegalContent(legalSettings.cookiePolicy.content, enabledLocales)
          ? item("cookie-policy", "Cookie Policy 已配置", "passed", "info", undefined, undefined, "/admin/settings/legal-pages")
          : item("cookie-policy", "Cookie Policy 缺失或内容过短", "warning", "warning", undefined, "建议补齐 Cookie Policy。", "/admin/settings/legal-pages"),
        legalPolicyKeys.has("terms-of-service")
          ? item("terms", "Terms of Service 页面可用", "passed", "info", undefined, undefined, "/admin/content/policies")
          : item("terms", "Terms of Service 页面缺失", "warning", "warning", undefined, "请检查政策页面管理。", "/admin/content/policies"),
        aboutDefault?.hero.title || aboutDefault?.intro.content
          ? item("about", "About Us 内容已配置", "passed", "info", undefined, undefined, "/admin/about")
          : item("about", "About Us 内容不足", "warning", "warning", undefined, "建议补充公司介绍。", "/admin/about"),
        contactSettings.formEnabled || hasText(contactSettings.contactEmail)
          ? item("contact-page", "Contact Us 页面具备基础联系能力", "passed", "info", undefined, undefined, "/admin/content/contact-us")
          : item("contact-page", "Contact Us 页面联系能力不足", "warning", "warning", undefined, "请补充联系方式或启用表单。", "/admin/content/contact-us"),
        cookieSettings.enabled
          ? item("cookie-consent", "Cookie Consent 已启用", "passed", "info", undefined, undefined, "/admin/seo/cookie-consent")
          : item("cookie-consent", "Cookie Consent 未启用", "warning", "warning", undefined, "如果使用 Analytics/Marketing Cookie，建议启用 Cookie Consent。", "/admin/seo/cookie-consent"),
        siteSettings.footerSettings.footerConfig.columns.some((column) => column.enabled && column.type === "legalPages")
          ? item("footer-legal", "Footer legal links 区块已启用", "passed", "info", undefined, undefined, "/admin/settings/footer")
          : item("footer-legal", "Footer legal links 区块未启用", "warning", "warning", undefined, "建议在页脚展示法律政策链接。", "/admin/settings/footer")
      ]
    },
    {
      id: "store",
      label: "商城基础功能",
      description: "产品、购物车、支付和货币配置。",
      items: [
        productCounts.available
          ? productCounts.total > 0
            ? item("products", "已有产品数据", "passed", "info", `${productCounts.total} products`, undefined, "/admin/products")
            : item("products", "尚未创建产品", "warning", "warning", undefined, "请至少创建一个产品。", "/admin/products/new")
          : item("products", "产品数量检查不可用", "skipped", "info", "本地数据库不可用时会跳过。", undefined, "/admin/products"),
        productCounts.available
          ? productCounts.active > 0
            ? item("active-products", "已有 ACTIVE 产品", "passed", "info", `${productCounts.active} active`, undefined, "/admin/products")
            : item("active-products", "没有 ACTIVE 产品", "warning", "warning", undefined, "请发布至少一个可见产品。", "/admin/products")
          : item("active-products", "ACTIVE 产品检查不可用", "skipped", "info", undefined, undefined, "/admin/products"),
        cartSettings.enabled
          ? item("cart", "购物车已启用", "passed", "info", undefined, undefined, "/admin/cart-settings")
          : item("cart", "购物车当前关闭", "skipped", "info", "适合 B2B 展示/询盘模式。", undefined, "/admin/cart-settings"),
        hasAnyPayment
          ? item("payment", "至少一种支付方式可用", "passed", "info", undefined, undefined, "/admin/payments")
          : cartSettings.enabled
            ? item("payment", "购物车已启用但支付未配置", "failed", "blocker", undefined, "请配置 Stripe、PayPal 或手动收款方式。", "/admin/payments")
            : item("payment", "支付方式未配置", "warning", "warning", "购物车关闭时可稍后配置。", undefined, "/admin/payments"),
        currencySettings.enabledCurrencies.length
          ? item("currencies", "货币设置可用", "passed", "info", `${currencySettings.defaultCurrency}; ${currencySettings.enabledCurrencies.join(", ")}`, undefined, "/admin/settings/currency")
          : item("currencies", "货币设置缺失", "warning", "warning", undefined, "请检查货币与汇率。", "/admin/settings/currency"),
        publicNotifications.emailNotifyNewOrder || publicNotifications.notifyNewOrder
          ? item("order-notification", "订单通知事件已开启", "passed", "info", undefined, undefined, "/admin/notifications/events")
          : item("order-notification", "订单通知事件未开启", "warning", "warning", undefined, "建议开启新订单通知。", "/admin/notifications/events")
      ]
    },
    {
      id: "notifications",
      label: "通知设置",
      description: "Telegram、SMTP、Gmail API 等后台通知渠道。",
      items: [
        telegramReady
          ? item("telegram", "Telegram 通知已启用且配置完整", "passed", "info", undefined, undefined, "/admin/notifications/telegram")
          : publicNotifications.telegramEnabled
            ? item("telegram", "Telegram 已启用但配置不完整", "warning", "warning", undefined, "请检查 Bot Token 和 Chat ID。", "/admin/notifications/telegram")
            : item("telegram", "Telegram 通知未启用", "skipped", "info", undefined, undefined, "/admin/notifications/telegram"),
        smtpReady
          ? item("smtp", "SMTP 通知已启用且配置完整", "passed", "info", undefined, undefined, "/admin/notifications/smtp")
          : publicNotifications.emailEnabled && publicNotifications.emailProvider === "smtp"
            ? item("smtp", "SMTP 已启用但配置不完整", "warning", "warning", undefined, "请检查 SMTP host/user/password。", "/admin/notifications/smtp")
            : item("smtp", "SMTP 通知未启用", "skipped", "info", undefined, undefined, "/admin/notifications/smtp"),
        gmailReady
          ? item("gmail", "Gmail API 通知已启用且配置完整", "passed", "info", undefined, undefined, "/admin/notifications/gmail")
          : publicNotifications.emailEnabled && publicNotifications.emailProvider === "gmail_api"
            ? item("gmail", "Gmail API 已启用但配置不完整", "warning", "warning", undefined, "请检查 Client ID/Secret/Refresh Token/Sender。", "/admin/notifications/gmail")
            : item("gmail", "Gmail API 通知未启用", "skipped", "info", undefined, undefined, "/admin/notifications/gmail"),
        hasAdminNotificationChannel
          ? item("admin-channel", "至少一个管理员通知渠道可用", "passed", "info", undefined, undefined, "/admin/notifications")
          : item("admin-channel", "没有可用管理员通知渠道", "warning", "warning", undefined, "建议至少配置 Telegram、SMTP 或 Gmail API 其中一种。", "/admin/notifications"),
        hasAdminNotificationChannel && (publicNotifications.emailNotifyNewContactMessage || publicNotifications.notifyNewContactMessage || publicNotifications.emailNotifyNewOrder || publicNotifications.notifyNewOrder)
          ? item("event-routing", "关键通知事件可能触达管理员", "passed", "info", undefined, undefined, "/admin/notifications/events")
          : item("event-routing", "关键通知事件未完整开启", "warning", "warning", undefined, "请确认新留言和新订单通知事件已开启。", "/admin/notifications/events")
      ]
    }
  ];

  const allItems = groups.flatMap((group) => group.items);
  const blockers = allItems.filter((entry) => entry.status === "failed" && entry.severity === "blocker").length;
  const warnings = allItems.filter((entry) => entry.status === "warning" || (entry.status === "failed" && entry.severity !== "blocker")).length;
  const passed = allItems.filter((entry) => entry.status === "passed").length;
  const skipped = allItems.filter((entry) => entry.status === "skipped").length;

  return {
    overallStatus: blockers ? "not_ready" : warnings ? "needs_attention" : "ready",
    summary: {
      blockers,
      warnings,
      passed,
      skipped,
      total: allItems.length
    },
    groups
  };
}
