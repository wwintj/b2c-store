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
  impact?: string;
  suggestion?: string;
  href?: string;
  actionLabel?: string;
  sourceLabel?: string;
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
  actionLabel = "去设置",
  impact?: string,
  sourceLabel?: string
): LaunchChecklistItem {
  return { id, label, status, severity, details, impact, suggestion, href, actionLabel, sourceLabel };
}

const actionableDefaults: Record<
  string,
  {
    sourceLabel: string;
    details: string;
    impact: string;
    suggestion: string;
    actionLabel?: string;
  }
> = {
  "site-name": {
    sourceLabel: "站点配置 / 基础设定",
    details: "前台站点名称为空。",
    impact: "站点名称会出现在浏览器标题、品牌区域和部分 SEO fallback 中，缺失会让新站看起来未初始化。",
    suggestion: "进入基础设定，填写面向客户展示的前台站点名称。",
    actionLabel: "去基础设定"
  },
  "brand-name": {
    sourceLabel: "站点配置 / 基础设定",
    details: "Footer 的公司或品牌名称为空。",
    impact: "页脚缺少品牌归属会降低客户信任，也不利于客户确认站点主体。",
    suggestion: "填写公司名或品牌名，保持和 Logo、About Us、法务页面一致。",
    actionLabel: "去基础设定"
  },
  logo: {
    sourceLabel: "站点配置 / Header 导航",
    details: "桌面端或移动端 Logo 尚未上传。",
    impact: "页面页头缺少品牌识别，客户第一眼看到的站点专业度会下降。",
    suggestion: "上传清晰的品牌 Logo，建议同时检查桌面端与移动端显示。",
    actionLabel: "去 Header 设置"
  },
  favicon: {
    sourceLabel: "站点配置 / Header 导航",
    details: "浏览器标签页 favicon 尚未设置。",
    impact: "用户在多个标签页之间切换时不容易识别站点，收藏夹展示也不够专业。",
    suggestion: "上传方形 favicon，建议使用 32x32 或 512x512 的清晰图标。",
    actionLabel: "去 Header 设置"
  },
  "home-title": {
    sourceLabel: "站点配置 / 首页设置",
    details: "首页标题或 Hero 标题为空。",
    impact: "首页缺少明确标题会影响用户理解站点定位，也会削弱首页 SEO fallback。",
    suggestion: "填写一句清楚表达品牌、产品或服务定位的首页标题。",
    actionLabel: "去首页设置"
  },
  currency: {
    sourceLabel: "站点配置 / 货币与汇率",
    details: "默认货币或启用货币配置不完整。",
    impact: "前台价格展示和结算可能缺少稳定的默认货币。",
    suggestion: "检查默认货币、启用货币和汇率设置。",
    actionLabel: "去货币设置"
  },
  "enabled-locales": {
    sourceLabel: "站点配置 / 语言设置",
    details: "当前没有任何启用语言。",
    impact: "前台无法确定应该展示哪套语言内容，可能导致页面路由或语言切换异常。",
    suggestion: "至少启用一种内置语言，并确认默认语言。",
    actionLabel: "去语言设置"
  },
  "default-locale": {
    sourceLabel: "站点配置 / 语言设置",
    details: "默认语言为空。",
    impact: "默认语言缺失会影响首页跳转、SEO hreflang 和无语言前缀页面的展示。",
    suggestion: "选择一个启用语言作为默认语言。",
    actionLabel: "去语言设置"
  },
  "default-enabled": {
    sourceLabel: "站点配置 / 语言设置",
    details: "默认语言没有包含在启用语言列表中。",
    impact: "用户进入默认语言页面时可能被重定向到不可用语言或出现 404。",
    suggestion: "把默认语言加入启用语言，或重新选择一个已启用语言作为默认语言。",
    actionLabel: "去语言设置"
  },
  "valid-locales": {
    sourceLabel: "站点配置 / 语言设置",
    details: "启用语言中存在非系统内置 locale。",
    impact: "非法 locale 可能导致 messages 加载失败、路由异常或 sitemap 输出错误。",
    suggestion: "重新保存语言设置，只保留系统支持的语言。",
    actionLabel: "去语言设置"
  },
  "seo-title": {
    sourceLabel: "SEO 设置",
    details: "首页 SEO title 未填写。",
    impact: "搜索结果标题可能使用不理想的 fallback，影响点击率和品牌展示。",
    suggestion: "填写包含品牌名和核心业务关键词的首页 SEO title。",
    actionLabel: "去 SEO 设置"
  },
  "seo-description": {
    sourceLabel: "SEO 设置",
    details: "首页 meta description 未填写。",
    impact: "搜索结果可能无法展示清晰摘要，用户不容易判断页面是否相关。",
    suggestion: "填写 80-160 字左右的首页描述，说明产品、服务和目标客户。",
    actionLabel: "去 SEO 设置"
  },
  "og-image": {
    sourceLabel: "SEO 设置",
    details: "默认 OG image 未配置。",
    impact: "页面分享到社交平台时可能没有清晰预览图。",
    suggestion: "上传一张适合社交分享的默认图片，建议横向 1200x630。",
    actionLabel: "去 SEO 设置"
  },
  sitemap: {
    sourceLabel: "SEO 设置",
    details: "sitemap.xml 当前未启用。",
    impact: "搜索引擎更难快速发现站点页面。",
    suggestion: "开启 sitemap，并上线后确认 /sitemap.xml 可访问。",
    actionLabel: "去 SEO 设置"
  },
  robots: {
    sourceLabel: "SEO 设置",
    details: "robots.txt 当前未启用。",
    impact: "搜索引擎爬虫缺少明确抓取指引。",
    suggestion: "开启 robots.txt，并确认没有误阻止公开页面。",
    actionLabel: "去 SEO 设置"
  },
  indexnow: {
    sourceLabel: "SEO / 搜索引擎提交",
    details: "IndexNow 未启用或 key 缺失。",
    impact: "新内容发布后不会主动通知支持 IndexNow 的搜索引擎。",
    suggestion: "配置 IndexNow key 并启用自动提交；本检查页不会主动提交 URL。",
    actionLabel: "去搜索引擎设置"
  },
  verification: {
    sourceLabel: "SEO / 搜索引擎提交",
    details: "尚未配置 Google、Bing、Yandex 或 Baidu 验证码。",
    impact: "站点上线后不方便在搜索引擎工具中验证所有权和查看收录数据。",
    suggestion: "至少配置 Google Search Console 或 Bing Webmaster Tools 验证码。",
    actionLabel: "去搜索引擎设置"
  },
  "contact-email": {
    sourceLabel: "内容管理 / 联系我们",
    details: "Contact email 或 Footer 联系邮箱为空。",
    impact: "客户提交表单或查找联系方式后，管理员可能收不到询盘。",
    suggestion: "填写一个稳定接收客户询盘的邮箱，并建议测试一次联系表单通知。",
    actionLabel: "去联系设置"
  },
  phone: {
    sourceLabel: "内容管理 / 联系我们",
    details: "联系电话为空。",
    impact: "客户无法通过电话确认业务真实性，尤其外贸客户会更依赖可验证联系方式。",
    suggestion: "填写可公开展示的业务电话，注意区号格式。",
    actionLabel: "去联系设置"
  },
  whatsapp: {
    sourceLabel: "内容管理 / 联系我们",
    details: "WhatsApp 联系方式为空。",
    impact: "外贸客户常用 WhatsApp 快速询盘，缺失会降低转化入口。",
    suggestion: "填写 WhatsApp 号码，建议包含国家区号。",
    actionLabel: "去联系设置"
  },
  "contact-form": {
    sourceLabel: "内容管理 / 联系我们",
    details: "Contact form 当前关闭。",
    impact: "访客无法通过站内表单提交询盘。",
    suggestion: "如果希望接收站内留言，请启用 Contact form 并配置通知渠道。",
    actionLabel: "去联系设置"
  },
  "contact-notification": {
    sourceLabel: "通知管理",
    details: "没有可用的管理员通知渠道。",
    impact: "访客留言后，管理员可能无法及时收到提醒。",
    suggestion: "配置 Telegram、SMTP 或 Gmail API 至少一种通知方式。",
    actionLabel: "去通知设置"
  },
  privacy: {
    sourceLabel: "站点配置 / Legal Pages",
    details: "Privacy Policy 未启用、未填写或内容过短。",
    impact: "隐私政策是站点上线的基础信任页面，也会影响广告投放和部分市场合规。",
    suggestion: "补齐隐私政策内容，并确认前台 Privacy Policy 页面可以访问。",
    actionLabel: "去 Legal Pages"
  },
  "cookie-policy": {
    sourceLabel: "站点配置 / Legal Pages",
    details: "Cookie Policy 未启用、未填写或内容过短。",
    impact: "如果站点使用统计、营销或偏好 Cookie，缺少说明会影响合规和用户信任。",
    suggestion: "补齐 Cookie Policy，并和 Cookie Consent 设置保持一致。",
    actionLabel: "去 Legal Pages"
  },
  terms: {
    sourceLabel: "内容管理 / 政策页面",
    details: "Terms of Service 页面未发布或未被 sitemap 识别。",
    impact: "客户缺少交易条款、服务边界和责任说明。",
    suggestion: "创建并发布 Terms of Service 页面。",
    actionLabel: "去政策页面"
  },
  about: {
    sourceLabel: "内容管理 / About Us",
    details: "About Us 的核心内容为空或不足。",
    impact: "客户无法快速了解公司背景、能力和可信度。",
    suggestion: "补充公司介绍、优势、服务范围或品牌故事。",
    actionLabel: "去 About Us"
  },
  "cookie-consent": {
    sourceLabel: "SEO / Cookie Consent",
    details: "Cookie Consent 当前未启用。",
    impact: "如果站点使用 Analytics 或 Marketing Cookie，缺少同意管理会影响合规。",
    suggestion: "上线前确认 Cookie 使用情况；如使用非必要 Cookie，请启用 Cookie Consent。",
    actionLabel: "去 Cookie 设置"
  },
  "footer-legal": {
    sourceLabel: "站点配置 / Footer 页脚",
    details: "Footer 中没有启用法律政策链接区块。",
    impact: "用户不容易从页面底部找到隐私政策、服务条款等信任页面。",
    suggestion: "在 Footer 配置中启用 Legal Pages 栏目。",
    actionLabel: "去 Footer 设置"
  },
  products: {
    sourceLabel: "商品管理 / 全部商品",
    details: "当前没有可用于前台展示的产品数据。",
    impact: "客户进入 Products 页面时可能看不到任何商品。",
    suggestion: "至少创建一个产品，并补齐图片、价格或询盘信息。",
    actionLabel: "去新增商品"
  },
  "active-products": {
    sourceLabel: "商品管理 / 全部商品",
    details: "当前没有 ACTIVE 状态的产品。",
    impact: "产品已创建但未发布时，前台产品列表可能为空。",
    suggestion: "检查产品状态，将准备好的产品发布为 ACTIVE。",
    actionLabel: "去商品列表"
  },
  cart: {
    sourceLabel: "购物车设置",
    details: "购物车当前关闭。",
    impact: "当前站点不会走在线下单流程，更适合展示或询盘模式。",
    suggestion: "如果你计划在线收款，请开启购物车并配置支付方式。",
    actionLabel: "去购物车设置"
  },
  payment: {
    sourceLabel: "支付设置",
    details: "当前没有可用支付方式。",
    impact: "购物车开启时，客户可以进入下单流程，但可能无法完成付款。",
    suggestion: "如果购物车开启，请配置 Stripe、PayPal、支付宝、微信支付或手动收款方式。",
    actionLabel: "去支付设置"
  },
  currencies: {
    sourceLabel: "站点配置 / 货币与汇率",
    details: "启用货币列表为空或默认货币不可用。",
    impact: "产品价格和 Checkout 金额可能无法稳定展示。",
    suggestion: "至少启用一种货币，并确认默认货币可用。",
    actionLabel: "去货币设置"
  },
  "order-notification": {
    sourceLabel: "通知管理 / 通知事件设置",
    details: "新订单通知事件未开启。",
    impact: "客户下单后，管理员可能无法及时收到订单提醒。",
    suggestion: "开启新订单通知，并确认至少一个通知渠道可用。",
    actionLabel: "去通知事件"
  },
  telegram: {
    sourceLabel: "通知管理 / Telegram 通知",
    details: "Telegram 已启用但 Bot Token 或 Chat ID 不完整。",
    impact: "Telegram 通知可能发送失败。",
    suggestion: "检查 Bot Token、Chat ID，并使用独立测试按钮验证。",
    actionLabel: "去 Telegram 设置"
  },
  smtp: {
    sourceLabel: "通知管理 / SMTP 通知",
    details: "SMTP 已启用但 host、user 或 password 不完整。",
    impact: "邮件通知可能无法发送给管理员或客户。",
    suggestion: "补齐 SMTP 配置并发送测试邮件。",
    actionLabel: "去 SMTP 设置"
  },
  gmail: {
    sourceLabel: "通知管理 / Gmail API 通知",
    details: "Gmail API 已启用但 OAuth 配置不完整。",
    impact: "Gmail API 邮件通知可能无法发送。",
    suggestion: "检查 Client ID、Client Secret、Refresh Token 和发件邮箱。",
    actionLabel: "去 Gmail 设置"
  },
  "admin-channel": {
    sourceLabel: "通知管理",
    details: "没有可用的管理员通知渠道。",
    impact: "订单、留言或关键事件发生后，管理员可能无法及时收到提醒。",
    suggestion: "配置 Telegram、SMTP 或 Gmail API 至少一种渠道。",
    actionLabel: "去通知设置"
  },
  "event-routing": {
    sourceLabel: "通知管理 / 通知事件设置",
    details: "新留言或新订单等关键事件未完整开启。",
    impact: "即使通知渠道配置成功，关键事件也可能不会触发通知。",
    suggestion: "检查通知事件开关，至少开启新留言和新订单通知。",
    actionLabel: "去通知事件"
  }
};

function makeActionableGroups(groups: LaunchChecklistGroup[]) {
  return groups.map((group) => ({
    ...group,
    items: group.items.map((entry) => {
      const defaults = actionableDefaults[entry.id];

      if (!defaults) {
        return entry;
      }

      const needsActionableCopy = entry.status !== "passed";

      return {
        ...entry,
        sourceLabel: entry.sourceLabel || defaults.sourceLabel,
        details: needsActionableCopy ? entry.details || defaults.details : entry.details,
        impact: needsActionableCopy ? entry.impact || defaults.impact : entry.impact,
        suggestion: needsActionableCopy ? entry.suggestion || defaults.suggestion : entry.suggestion,
        actionLabel: entry.actionLabel === "去设置" && defaults.actionLabel ? defaults.actionLabel : entry.actionLabel
      };
    })
  }));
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
            : item(
                "payment",
                "支付配置已跳过",
                "skipped",
                "info",
                "当前购物车关闭，客户不会直接在线下单。支付设置不是当前上线阻塞项。",
                "如果你计划在线收款，请先开启购物车，再配置支付方式。",
                "/admin/cart-settings",
                "去购物车设置"
              ),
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
          : cartSettings.enabled
            ? item(
                "admin-channel",
                "购物车已启用但管理员通知渠道不可用",
                "failed",
                "blocker",
                undefined,
                "请至少配置 Telegram、SMTP 或 Gmail API 其中一种，避免漏看订单。",
                "/admin/notifications"
              )
            : item("admin-channel", "没有可用管理员通知渠道", "warning", "warning", undefined, "建议至少配置 Telegram、SMTP 或 Gmail API 其中一种。", "/admin/notifications"),
        hasAdminNotificationChannel && (publicNotifications.emailNotifyNewContactMessage || publicNotifications.notifyNewContactMessage || publicNotifications.emailNotifyNewOrder || publicNotifications.notifyNewOrder)
          ? item("event-routing", "关键通知事件可能触达管理员", "passed", "info", undefined, undefined, "/admin/notifications/events")
          : item("event-routing", "关键通知事件未完整开启", "warning", "warning", undefined, "请确认新留言和新订单通知事件已开启。", "/admin/notifications/events")
      ]
    }
  ];

  const actionableGroups = makeActionableGroups(groups);
  const allItems = actionableGroups.flatMap((group) => group.items);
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
    groups: actionableGroups
  };
}
