import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import type { PublicPaymentSettings } from "../src/lib/settings/payment-settings";
import {
  buildPaymentAuditSummary,
  getPaymentEnablementError,
  getPaymentMethodHealth,
  getStoreHealth
} from "../src/lib/settings/store-health";
import { defaultCartSettings } from "../src/lib/settings/cart-settings";
import { defaultCurrencySettings } from "../src/lib/settings/currency-settings";
import { defaultShippingSettings } from "../src/lib/settings/shipping-settings";
import { defaultTaxSettings } from "../src/lib/settings/tax-settings";

function paymentFixture(): PublicPaymentSettings {
  return {
    stripe: { enabled: false, mode: "test", publishableKey: "", currency: "USD", hasSecretKey: false, hasWebhookSecret: false },
    paypal: { enabled: false, mode: "sandbox", clientId: "", currency: "USD", hasClientSecret: false },
    alipay: {
      enabled: false, mode: "manual_qr", environment: "production", appId: "", gatewayUrl: "", currency: "CNY",
      qrCodeUrl: "", qrCodeOriginalFileName: "", qrCodeStoredFileName: "", qrCodeMimeType: "", qrCodeSize: null,
      paymentInstructions: "", paymentProofMode: "optional", hasAppPrivateKey: false, hasAlipayPublicKey: false
    },
    wechatPay: {
      enabled: false, mode: "manual_qr", environment: "production", appId: "", mchId: "", merchantCertificateSerial: "", currency: "CNY",
      qrCodeUrl: "", qrCodeOriginalFileName: "", qrCodeStoredFileName: "", qrCodeMimeType: "", qrCodeSize: null,
      paymentInstructions: "", paymentProofMode: "optional", hasApiV3Key: false, hasMerchantPrivateKey: false, hasPlatformCertificate: false
    }
  };
}

async function run() {
  const stripeReady = paymentFixture();
  stripeReady.stripe = { ...stripeReady.stripe, enabled: true, publishableKey: "pk_test", hasSecretKey: true };
  assert.equal(getPaymentMethodHealth("stripe", stripeReady).available, true);
  stripeReady.stripe.hasSecretKey = false;
  assert.equal(getPaymentMethodHealth("stripe", stripeReady).available, false);
  assert.equal(getPaymentEnablementError("stripe", stripeReady), "incomplete_stripe_config");
  stripeReady.stripe.enabled = false;
  assert.equal(getPaymentEnablementError("stripe", stripeReady), null, "disabled incomplete Stripe may be saved");

  const paypalReady = paymentFixture();
  paypalReady.paypal = { ...paypalReady.paypal, enabled: true, clientId: "client", hasClientSecret: true };
  assert.equal(getPaymentMethodHealth("paypal", paypalReady).available, true);
  paypalReady.paypal.clientId = "";
  assert.equal(getPaymentEnablementError("paypal", paypalReady), "incomplete_paypal_config");
  paypalReady.paypal.enabled = false;
  assert.equal(getPaymentEnablementError("paypal", paypalReady), null, "disabled incomplete PayPal may be saved");

  const alipayReady = paymentFixture();
  alipayReady.alipay = { ...alipayReady.alipay, enabled: true, qrCodeUrl: "/qr/alipay.webp", paymentInstructions: "扫码后上传凭证" };
  assert.equal(getPaymentMethodHealth("alipay", alipayReady).available, true);
  alipayReady.alipay.qrCodeUrl = "";
  assert.equal(getPaymentEnablementError("alipay", alipayReady), "incomplete_alipay_manual_config");
  alipayReady.alipay.qrCodeUrl = "/qr/alipay.webp";
  alipayReady.alipay.paymentInstructions = "";
  assert.equal(getPaymentEnablementError("alipay", alipayReady), "incomplete_alipay_manual_config");
  alipayReady.alipay.mode = "api";
  assert.equal(getPaymentMethodHealth("alipay", alipayReady).available, false);
  assert.equal(getPaymentMethodHealth("alipay", alipayReady).status, "模式尚未开放");
  assert.equal(getPaymentEnablementError("alipay", alipayReady), "unsupported_payment_mode");
  alipayReady.alipay.enabled = false;
  assert.equal(getPaymentEnablementError("alipay", alipayReady), null, "disabled Alipay API config may be saved");

  const wechatReady = paymentFixture();
  wechatReady.wechatPay = { ...wechatReady.wechatPay, enabled: true, qrCodeStoredFileName: "wechat.webp", paymentInstructions: "扫码支付" };
  assert.equal(getPaymentMethodHealth("wechatPay", wechatReady).available, true);
  wechatReady.wechatPay.mode = "api";
  assert.equal(getPaymentMethodHealth("wechatPay", wechatReady).available, false);
  assert.equal(getPaymentEnablementError("wechatPay", wechatReady), "unsupported_payment_mode");
  wechatReady.wechatPay.enabled = false;
  assert.equal(getPaymentEnablementError("wechatPay", wechatReady), null, "disabled WeChat API config may be saved");

  const configuredDisabled = paymentFixture();
  configuredDisabled.stripe = { ...configuredDisabled.stripe, publishableKey: "pk_test", hasSecretKey: true };
  assert.equal(getPaymentMethodHealth("stripe", configuredDisabled).status, "已配置未启用");
  assert.equal(getPaymentMethodHealth("paypal", configuredDisabled).status, "未配置");

  const storeHealth = getStoreHealth({
    cart: { ...defaultCartSettings, enabled: true }, payments: stripeReady,
    currencies: defaultCurrencySettings, shipping: defaultShippingSettings, tax: defaultTaxSettings
  });
  assert.equal(storeHealth.availablePaymentCount, 0);
  assert.ok(storeHealth.issues.includes("商城销售已启用，但当前没有可用支付方式。"));

  const auditText = JSON.stringify(buildPaymentAuditSummary(configuredDisabled));
  for (const forbidden of ["secretKey", "webhookSecret", "clientSecret", "appPrivateKey", "apiV3Key", "merchantPrivateKey", "platformCertificate", "paymentInstructions"]) {
    assert.equal(auditText.includes(`\"${forbidden}\"`), false, `audit summary must omit ${forbidden}`);
  }

  const [overview, paymentsOverview, form, actions, cartPage, cartForm, navigation, settingsOverview, auditLog] = await Promise.all([
    readFile("src/app/admin/store-settings/page.tsx", "utf8"),
    readFile("src/app/admin/payments/page.tsx", "utf8"),
    readFile("src/components/admin/payment-settings-form.tsx", "utf8"),
    readFile("src/lib/settings/payment-settings-actions.ts", "utf8"),
    readFile("src/app/admin/cart-settings/page.tsx", "utf8"),
    readFile("src/components/admin/cart-settings-form.tsx", "utf8"),
    readFile("src/lib/admin/admin-navigation.ts", "utf8"),
    readFile("src/app/admin/settings/page.tsx", "utf8"),
    readFile("src/lib/admin/audit-log.ts", "utf8")
  ]);

  for (const label of ["销售模式", "支付状态", "默认显示币种", "结账状态", "配置健康检查", "销售设置", "支付设置", "结账与计费", "促销工具", "优惠码管理"]) assert.ok(overview.includes(label));
  for (const removed of ["getEmailSubscriberStats", "getEmailSubscriptionSettings", "confirmedSubscribers", "已确认订阅者", 'href="/admin/marketing/email-subscription"']) assert.equal(overview.includes(removed), false, `store overview must not contain ${removed}`);
  for (const removed of ["paymentLinks", "method.mode", "method.environment", "method.currency", 'href="/admin/settings/currency"', 'href="/admin/shipping"', 'href="/admin/tax"']) assert.equal(overview.includes(removed), false, `store overview must not duplicate ${removed}`);
  assert.ok(overview.includes('href="/admin/cart-settings"'));
  assert.ok(overview.includes('href="/admin/payments"'));
  assert.ok(overview.includes('href="/admin/checkout-settings"'));
  assert.equal((overview.match(/进入设置/g) ?? []).length, 0, "payment channel detail links must be removed from store overview");
  for (const forbidden of ["testStripeConnection(", "testPaypalConnection(", "testAlipayConnection(", "testWechatPayConnection("]) assert.equal(overview.includes(forbidden), false);
  assert.ok(cartPage.includes('title="销售设置"'));
  assert.ok(cartPage.includes('callbackUrl="/admin/cart-settings"'));
  assert.ok(cartForm.includes("销售设置已保存"));
  assert.ok(paymentsOverview.includes('title="支付设置"'));
  assert.ok(paymentsOverview.includes("getPaymentMethodHealth"));
  assert.ok(paymentsOverview.includes("已启用不等于可用"));
  assert.ok(form.includes('{ href: "/admin/payments", label: "支付概览" }'));
  assert.ok(form.includes('aria-current={active ? "page" : undefined}'));
  assert.ok(form.includes("useAdminUnsavedChanges"));
  assert.ok(form.includes("UnsavedStatusIndicator"));
  assert.ok(form.includes("<details"));
  assert.equal(/<details[^>]+(?:open|defaultOpen)/.test(form), false);
  assert.equal(form.includes("testAlipayConnection"), false);
  assert.equal(form.includes("testWechatPayConnection"), false);
  assert.ok(form.includes("API 连接测试尚未开放"));
  assert.ok(form.includes("测试只使用当前已保存配置，不保存本页尚未提交的修改"));
  assert.ok(actions.includes("buildPaymentAuditSummary(toPublicPaymentSettings(settings))"));
  assert.equal(/after:\s*settings\b/.test(actions), false);
  assert.ok(actions.includes('enabled && mode === "api"'));
  assert.ok(actions.includes("getPaymentEnablementError"));
  assert.ok(cartForm.includes("AdminToast"));
  assert.ok(cartForm.includes("useAdminUnsavedChanges"));
  assert.ok(cartForm.includes("UnsavedStatusIndicator"));
  assert.ok(navigation.includes('{ href: "/admin/store-settings", label: "商店概览" }'));
  assert.ok(navigation.includes('{ href: "/admin/cart-settings", label: "销售设置" }'));
  assert.ok(navigation.includes('{ href: "/admin/payments", label: "支付设置" }'));
  assert.ok(navigation.includes('href: "/admin/checkout-settings"'));
  assert.equal((settingsOverview.match(/href: "\/admin\/settings/g) ?? []).length, 9, "site settings overview must contain exactly nine cards");
  for (const href of ["/admin/settings/site", "/admin/settings/contact-channels", "/admin/settings/floating-contact", "/admin/settings/languages", "/admin/settings/authentication", "/admin/settings/ai-content", "/admin/settings/analytics", "/admin/settings/header", "/admin/settings/footer"]) assert.ok(settingsOverview.includes(`href: "${href}"`));
  for (const removedHref of ["/admin/settings/home", "/admin/cart-settings", "/admin/payments", "/admin/settings/currency", "/admin/notifications", "/admin/seo", "/admin/settings/launch-checklist", "/admin/settings/production-health", "/admin/settings/legal-pages", "/admin/seo/cookie-consent", "/admin/audit-logs"]) assert.equal(settingsOverview.includes(`href: "${removedHref}"`), false, `${removedHref} must not be duplicated on site settings overview`);
  assert.ok(auditLog.includes("redactSensitive"));

  console.log("Admin store settings workspace checks passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
