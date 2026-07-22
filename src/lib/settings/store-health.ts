import { isCurrencyCode } from "@/lib/currency";
import type { CartSettings } from "@/lib/settings/cart-settings";
import type { CurrencySettings } from "@/lib/settings/currency-settings";
import type { PublicPaymentSettings } from "@/lib/settings/payment-settings";
import type { ShippingSettings } from "@/lib/settings/shipping-settings";
import type { TaxSettings } from "@/lib/settings/tax-settings";

export type PaymentMethodKey = keyof PublicPaymentSettings;
export type PaymentMethodHealth = {
  key: PaymentMethodKey;
  label: string;
  hasAnyConfig: boolean;
  configured: boolean;
  enabled: boolean;
  available: boolean;
  mode: string;
  environment: string;
  currency: string;
  status: "可用" | "已启用但配置不完整" | "已配置未启用" | "配置不完整" | "未配置" | "模式尚未开放";
  configurationLabel: "完整" | "不完整" | "未配置";
  issues: string[];
};

function currencyIssues(currency: string, currencies?: CurrencySettings) {
  const issues: string[] = [];
  if (!isCurrencyCode(currency)) return [`支付币种 ${currency || "（空）"} 不在系统支持范围内。`];
  if (currencies && !currencies.enabledCurrencies.includes(currency)) {
    issues.push(`支付币种 ${currency} 未在货币设置中启用。`);
  }
  if (currencies && currency !== "USD" && (!Number.isFinite(currencies.rates[currency]) || currencies.rates[currency] <= 0)) {
    issues.push(`支付币种 ${currency} 缺少有效汇率。`);
  }
  return issues;
}

function statusFor(input: {
  enabled: boolean;
  configured: boolean;
  hasAnyConfig: boolean;
  unsupported: boolean;
}) {
  if (input.unsupported) return "模式尚未开放" as const;
  if (input.enabled && input.configured) return "可用" as const;
  if (input.enabled) return "已启用但配置不完整" as const;
  if (input.configured) return "已配置未启用" as const;
  if (input.hasAnyConfig) return "配置不完整" as const;
  return "未配置" as const;
}

export function getPaymentMethodHealth(
  key: PaymentMethodKey,
  settings: PublicPaymentSettings,
  currencies?: CurrencySettings
): PaymentMethodHealth {
  if (key === "stripe") {
    const value = settings.stripe;
    const hasAnyConfig = Boolean(value.publishableKey || value.hasSecretKey || value.hasWebhookSecret);
    const currencyProblems = value.enabled || hasAnyConfig ? currencyIssues(value.currency, currencies) : [];
    const configured = Boolean(value.publishableKey && value.hasSecretKey && !currencyProblems.length);
    const issues = [...currencyProblems];
    if (value.enabled && !value.publishableKey) issues.push("Stripe 已启用，但缺少 Publishable Key。");
    if (value.enabled && !value.hasSecretKey) issues.push("Stripe 已启用，但缺少 Secret Key。");
    if ((value.enabled || hasAnyConfig) && !value.hasWebhookSecret) {
      issues.push(value.mode === "live" ? "Stripe Live 模式缺少 Webhook Secret，支付状态可能无法可靠同步。" : "Stripe Test 模式尚未配置 Webhook Secret。");
    }
    return {
      key,
      label: "Stripe",
      hasAnyConfig,
      configured,
      enabled: value.enabled,
      available: value.enabled && configured,
      mode: value.mode === "live" ? "Live" : "Test",
      environment: value.mode === "live" ? "正式环境" : "测试环境",
      currency: value.currency,
      status: statusFor({ enabled: value.enabled, configured, hasAnyConfig, unsupported: false }),
      configurationLabel: configured ? "完整" : hasAnyConfig ? "不完整" : "未配置",
      issues
    };
  }

  if (key === "paypal") {
    const value = settings.paypal;
    const hasAnyConfig = Boolean(value.clientId || value.hasClientSecret);
    const currencyProblems = value.enabled || hasAnyConfig ? currencyIssues(value.currency, currencies) : [];
    const configured = Boolean(value.clientId && value.hasClientSecret && !currencyProblems.length);
    const issues = [...currencyProblems];
    if (value.enabled && !value.clientId) issues.push("PayPal 已启用，但缺少 Client ID。");
    if (value.enabled && !value.hasClientSecret) issues.push("PayPal 已启用，但缺少 Client Secret。");
    return {
      key,
      label: "PayPal",
      hasAnyConfig,
      configured,
      enabled: value.enabled,
      available: value.enabled && configured,
      mode: value.mode === "live" ? "Live" : "Sandbox",
      environment: value.mode === "live" ? "正式环境" : "沙箱环境",
      currency: value.currency,
      status: statusFor({ enabled: value.enabled, configured, hasAnyConfig, unsupported: false }),
      configurationLabel: configured ? "完整" : hasAnyConfig ? "不完整" : "未配置",
      issues
    };
  }

  const value = key === "alipay" ? settings.alipay : settings.wechatPay;
  const label = key === "alipay" ? "支付宝" : "微信支付";
  const apiConfigured = key === "alipay"
    ? Boolean(settings.alipay.appId && settings.alipay.hasAppPrivateKey && settings.alipay.hasAlipayPublicKey)
    : Boolean(
        settings.wechatPay.appId
        && settings.wechatPay.mchId
        && settings.wechatPay.hasApiV3Key
        && settings.wechatPay.hasMerchantPrivateKey
        && settings.wechatPay.hasPlatformCertificate
      );
  const hasQrCode = Boolean(value.qrCodeUrl || value.qrCodeStoredFileName);
  const hasAnyConfig = Boolean(hasQrCode || value.paymentInstructions || apiConfigured);
  const unsupported = value.mode === "api";
  const currencyProblems = value.enabled || hasAnyConfig ? currencyIssues(value.currency, currencies) : [];
  const configured = value.mode === "manual_qr"
    && hasQrCode
    && Boolean(value.paymentInstructions.trim())
    && !currencyProblems.length;
  const issues = [...currencyProblems];
  if (unsupported) issues.push(`${label} API 模式尚未开放。`);
  if (value.enabled && value.mode === "manual_qr" && !hasQrCode) issues.push(`${label}手动二维码模式缺少收款二维码。`);
  if (value.enabled && value.mode === "manual_qr" && !value.paymentInstructions.trim()) issues.push(`${label}手动二维码模式缺少支付说明。`);

  return {
    key,
    label,
    hasAnyConfig,
    configured,
    enabled: value.enabled,
    available: value.enabled && configured && !unsupported,
    mode: value.mode === "manual_qr" ? "手动二维码" : value.mode === "api" ? "API（尚未开放）" : "关闭",
    environment: value.environment === "production" ? "正式环境" : "沙箱环境",
    currency: value.currency,
    status: statusFor({ enabled: value.enabled, configured, hasAnyConfig, unsupported }),
    configurationLabel: configured ? "完整" : hasAnyConfig ? "不完整" : "未配置",
    issues
  };
}

export function getPaymentEnablementError(key: PaymentMethodKey, settings: PublicPaymentSettings) {
  const health = getPaymentMethodHealth(key, settings);
  if (!health.enabled) return null;
  if ((key === "alipay" || key === "wechatPay") && settings[key].mode !== "manual_qr") {
    return "unsupported_payment_mode" as const;
  }
  if (health.configured) return null;
  if (key === "stripe") return "incomplete_stripe_config" as const;
  if (key === "paypal") return "incomplete_paypal_config" as const;
  if (key === "alipay") return "incomplete_alipay_manual_config" as const;
  return "incomplete_wechat_manual_config" as const;
}

export function getStoreHealth(input: {
  cart: CartSettings;
  payments: PublicPaymentSettings;
  currencies: CurrencySettings;
  shipping: ShippingSettings;
  tax: TaxSettings;
}) {
  const paymentMethods = (["stripe", "paypal", "alipay", "wechatPay"] as const).map((key) =>
    getPaymentMethodHealth(key, input.payments, input.currencies)
  );
  const issues = paymentMethods.flatMap((method) => method.issues);
  const availablePaymentCount = paymentMethods.filter((method) => method.available).length;
  const enabledPaymentCount = paymentMethods.filter((method) => method.enabled).length;
  const configuredPaymentCount = paymentMethods.filter((method) => method.configured).length;

  if (input.cart.enabled && availablePaymentCount === 0) issues.unshift("商城销售已启用，但当前没有可用支付方式。");
  if (!input.cart.enabled && enabledPaymentCount > 0) issues.unshift("商城销售已关闭，但仍有支付方式保持启用；可在正式开放商城前保留配置。");
  if (!input.currencies.enabledCurrencies.includes(input.currencies.defaultCurrency)) issues.push("默认显示币种未在启用币种列表中。");
  if (input.shipping.enabled) {
    if (!isCurrencyCode(input.shipping.currency)) issues.push("配送币种不在系统支持范围内。");
    if (input.shipping.defaultShippingAmount < 0) issues.push("默认运费不能为负数。");
    if (input.shipping.freeShippingEnabled && input.shipping.freeShippingThreshold < 0) issues.push("全局满额包邮门槛不能为负数。");
  }
  if (input.tax.enabled) {
    if (!isCurrencyCode(input.tax.currency)) issues.push("税费币种不在系统支持范围内。");
    if (input.tax.defaultTaxRate < 0) issues.push("默认税率不能为负数。");
    if (input.tax.countryRates.some((rate) => rate.taxRate < 0)) issues.push("国家税率规则不能包含负数税率。");
  }

  return {
    paymentMethods,
    availablePaymentCount,
    enabledPaymentCount,
    configuredPaymentCount,
    needsAttentionCount: paymentMethods.filter((method) => method.enabled && !method.available).length,
    issues: [...new Set(issues)]
  };
}

export function buildPaymentAuditSummary(settings: PublicPaymentSettings) {
  return {
    stripe: {
      enabled: settings.stripe.enabled,
      mode: settings.stripe.mode,
      currency: settings.stripe.currency,
      publishableKeyConfigured: Boolean(settings.stripe.publishableKey),
      secretKeyConfigured: settings.stripe.hasSecretKey,
      webhookConfigured: settings.stripe.hasWebhookSecret
    },
    paypal: {
      enabled: settings.paypal.enabled,
      mode: settings.paypal.mode,
      currency: settings.paypal.currency,
      clientIdConfigured: Boolean(settings.paypal.clientId),
      clientSecretConfigured: settings.paypal.hasClientSecret
    },
    alipay: {
      enabled: settings.alipay.enabled,
      mode: settings.alipay.mode,
      environment: settings.alipay.environment,
      currency: settings.alipay.currency,
      qrCodeConfigured: Boolean(settings.alipay.qrCodeUrl || settings.alipay.qrCodeStoredFileName),
      paymentInstructionsConfigured: Boolean(settings.alipay.paymentInstructions),
      apiCredentialsConfigured: Boolean(settings.alipay.appId && settings.alipay.hasAppPrivateKey && settings.alipay.hasAlipayPublicKey)
    },
    wechatPay: {
      enabled: settings.wechatPay.enabled,
      mode: settings.wechatPay.mode,
      environment: settings.wechatPay.environment,
      currency: settings.wechatPay.currency,
      qrCodeConfigured: Boolean(settings.wechatPay.qrCodeUrl || settings.wechatPay.qrCodeStoredFileName),
      paymentInstructionsConfigured: Boolean(settings.wechatPay.paymentInstructions),
      apiCredentialsConfigured: Boolean(
        settings.wechatPay.appId
        && settings.wechatPay.mchId
        && settings.wechatPay.hasApiV3Key
        && settings.wechatPay.hasMerchantPrivateKey
        && settings.wechatPay.hasPlatformCertificate
      )
    }
  };
}
