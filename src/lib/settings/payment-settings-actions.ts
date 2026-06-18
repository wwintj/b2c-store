"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { prisma } from "@/lib/prisma";
import {
  getPaymentSettings,
  type ChinaPayEnvironment,
  type ChinaPayMode,
  type PaymentProofMode,
  type PaymentSettings,
  type PaypalMode,
  type StripeMode
} from "@/lib/settings/payment-settings";
import { canEncryptSecrets, encryptSecret } from "@/lib/security/secret-crypto";
import { savePublicImageUpload } from "@/lib/uploads/image-storage";

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function bool(formData: FormData, key: string) {
  return text(formData.get(key)) === "true";
}

function finalSecret(next: string, current: string, clear: boolean) {
  if (clear) return "";
  if (isMaskedSecretInput(next)) return current;
  return next || current;
}

function encrypt(value: string) {
  return value ? encryptSecret(value) : "";
}

function isMaskedSecretInput(value: string) {
  return /^[•*]+$/.test(value.trim());
}

function stripeMode(value: string): StripeMode {
  return value === "live" ? "live" : "test";
}

function paypalMode(value: string): PaypalMode {
  return value === "live" ? "live" : "sandbox";
}

function chinaPayMode(value: string): ChinaPayMode {
  return value === "disabled" || value === "api" ? value : "manual_qr";
}

function chinaPayEnvironment(value: string): ChinaPayEnvironment {
  return value === "sandbox" ? "sandbox" : "production";
}

function paymentProofMode(value: string): PaymentProofMode {
  return value === "required" || value === "disabled" ? value : "optional";
}

async function readQrCodeUpload(formData: FormData, current: {
  qrCodeUrl: string;
  qrCodeOriginalFileName: string;
  qrCodeStoredFileName: string;
  qrCodeMimeType: string;
  qrCodeSize: number | null;
}) {
  const qrCodeUrl = text(formData.get("qrCodeUrl"));
  const file = formData.get("qrCodeFile");

  if (file instanceof File && file.name && file.size > 0) {
    const uploaded = await savePublicImageUpload(file, "uploads/payments/qrcodes");
    return {
      qrCodeUrl: uploaded.url,
      qrCodeOriginalFileName: uploaded.originalFileName,
      qrCodeStoredFileName: uploaded.storedFileName,
      qrCodeMimeType: uploaded.mimeType,
      qrCodeSize: uploaded.size
    };
  }

  if (qrCodeUrl && qrCodeUrl === current.qrCodeUrl) {
    return {
      qrCodeUrl,
      qrCodeOriginalFileName: current.qrCodeOriginalFileName,
      qrCodeStoredFileName: current.qrCodeStoredFileName,
      qrCodeMimeType: current.qrCodeMimeType,
      qrCodeSize: current.qrCodeSize
    };
  }

  return {
    qrCodeUrl,
    qrCodeOriginalFileName: "",
    qrCodeStoredFileName: "",
    qrCodeMimeType: "",
    qrCodeSize: null
  };
}

async function save(settings: PaymentSettings, action = "update_payment_settings") {
  const hasSensitiveSettings = Boolean(
    settings.stripe.secretKey ||
      settings.stripe.webhookSecret ||
      settings.paypal.clientSecret ||
      settings.alipay.appPrivateKey ||
      settings.alipay.alipayPublicKey ||
      settings.wechatPay.apiV3Key ||
      settings.wechatPay.merchantPrivateKey ||
      settings.wechatPay.platformCertificate
  );

  if (hasSensitiveSettings && !canEncryptSecrets()) {
    return { ok: false, error: "missing_crypto_secret" };
  }

  await prisma.systemSetting.upsert({
    where: { key: "payment.settings" },
    update: {
      value: {
        stripe: {
          ...settings.stripe,
          secretKey: encrypt(settings.stripe.secretKey),
          webhookSecret: encrypt(settings.stripe.webhookSecret)
        },
        paypal: {
          ...settings.paypal,
          clientSecret: encrypt(settings.paypal.clientSecret)
        },
        alipay: {
          ...settings.alipay,
          appPrivateKey: encrypt(settings.alipay.appPrivateKey),
          alipayPublicKey: encrypt(settings.alipay.alipayPublicKey)
        },
        wechatPay: {
          ...settings.wechatPay,
          apiV3Key: encrypt(settings.wechatPay.apiV3Key),
          merchantPrivateKey: encrypt(settings.wechatPay.merchantPrivateKey),
          platformCertificate: encrypt(settings.wechatPay.platformCertificate)
        }
      },
      description: "Controls Stripe and PayPal payment settings."
    },
    create: {
      key: "payment.settings",
      value: {
        stripe: {
          ...settings.stripe,
          secretKey: encrypt(settings.stripe.secretKey),
          webhookSecret: encrypt(settings.stripe.webhookSecret)
        },
        paypal: {
          ...settings.paypal,
          clientSecret: encrypt(settings.paypal.clientSecret)
        },
        alipay: {
          ...settings.alipay,
          appPrivateKey: encrypt(settings.alipay.appPrivateKey),
          alipayPublicKey: encrypt(settings.alipay.alipayPublicKey)
        },
        wechatPay: {
          ...settings.wechatPay,
          apiV3Key: encrypt(settings.wechatPay.apiV3Key),
          merchantPrivateKey: encrypt(settings.wechatPay.merchantPrivateKey),
          platformCertificate: encrypt(settings.wechatPay.platformCertificate)
        }
      },
      description: "Controls Stripe and PayPal payment settings."
    }
  });

  revalidatePath("/admin/payments");
  revalidatePath("/admin/payments/stripe");
  revalidatePath("/admin/payments/paypal");
  revalidatePath("/admin/payments/alipay");
  revalidatePath("/admin/payments/wechat-pay");

  await writeAuditLog({
    action,
    entityType: "settings",
    entityId: "payment.settings",
    entityLabel: "支付設置",
    after: settings
  });

  return { ok: true };
}

export async function saveStripePaymentSettings(formData: FormData) {
  await requireSuperAdmin("/admin/payments/stripe");

  const current = await getPaymentSettings();
  const currency = (text(formData.get("currency")) || "USD").toUpperCase();

  if (!/^[A-Z]{3}$/.test(currency)) {
    return { ok: false, error: "invalid_currency" };
  }

  return save({
    ...current,
    stripe: {
      enabled: bool(formData, "enabled"),
      mode: stripeMode(text(formData.get("mode"))),
      secretKey: finalSecret(
        text(formData.get("secretKey")),
        current.stripe.secretKey,
        bool(formData, "clearSecretKey")
      ),
      publishableKey: text(formData.get("publishableKey")),
      webhookSecret: finalSecret(
        text(formData.get("webhookSecret")),
        current.stripe.webhookSecret,
        bool(formData, "clearWebhookSecret")
      ),
      currency
    }
  }, "update_stripe_settings");
}

export async function savePaypalPaymentSettings(formData: FormData) {
  await requireSuperAdmin("/admin/payments/paypal");

  const current = await getPaymentSettings();
  const currency = (text(formData.get("currency")) || "USD").toUpperCase();

  if (!/^[A-Z]{3}$/.test(currency)) {
    return { ok: false, error: "invalid_currency" };
  }

  return save({
    ...current,
    paypal: {
      enabled: bool(formData, "enabled"),
      mode: paypalMode(text(formData.get("mode"))),
      clientId: text(formData.get("clientId")),
      clientSecret: finalSecret(
        text(formData.get("clientSecret")),
        current.paypal.clientSecret,
        bool(formData, "clearClientSecret")
      ),
      currency
    }
  }, "update_paypal_settings");
}

export async function saveAlipayPaymentSettings(formData: FormData) {
  await requireSuperAdmin("/admin/payments/alipay");

  const current = await getPaymentSettings();
  const currency = (text(formData.get("currency")) || "CNY").toUpperCase();

  if (!/^[A-Z]{3}$/.test(currency)) {
    return { ok: false, error: "invalid_currency" };
  }

  let qrCode: Awaited<ReturnType<typeof readQrCodeUpload>>;
  try {
    qrCode = await readQrCodeUpload(formData, current.alipay);
  } catch {
    return { ok: false, error: "invalid_qr_code" };
  }

  return save({
    ...current,
    alipay: {
      enabled: bool(formData, "enabled"),
      mode: chinaPayMode(text(formData.get("mode"))),
      environment: chinaPayEnvironment(text(formData.get("environment"))),
      appId: text(formData.get("appId")),
      appPrivateKey: finalSecret(
        text(formData.get("appPrivateKey")),
        current.alipay.appPrivateKey,
        bool(formData, "clearAppPrivateKey")
      ),
      alipayPublicKey: finalSecret(
        text(formData.get("alipayPublicKey")),
        current.alipay.alipayPublicKey,
        bool(formData, "clearAlipayPublicKey")
      ),
      gatewayUrl: text(formData.get("gatewayUrl")),
      currency,
      ...qrCode,
      paymentInstructions: text(formData.get("paymentInstructions")),
      paymentProofMode: paymentProofMode(text(formData.get("paymentProofMode")))
    }
  }, "update_alipay_settings");
}

export async function saveWechatPayPaymentSettings(formData: FormData) {
  await requireSuperAdmin("/admin/payments/wechat-pay");

  const current = await getPaymentSettings();
  const currency = (text(formData.get("currency")) || "CNY").toUpperCase();

  if (!/^[A-Z]{3}$/.test(currency)) {
    return { ok: false, error: "invalid_currency" };
  }

  let qrCode: Awaited<ReturnType<typeof readQrCodeUpload>>;
  try {
    qrCode = await readQrCodeUpload(formData, current.wechatPay);
  } catch {
    return { ok: false, error: "invalid_qr_code" };
  }

  return save({
    ...current,
    wechatPay: {
      enabled: bool(formData, "enabled"),
      mode: chinaPayMode(text(formData.get("mode"))),
      environment: chinaPayEnvironment(text(formData.get("environment"))),
      appId: text(formData.get("appId")),
      mchId: text(formData.get("mchId")),
      apiV3Key: finalSecret(
        text(formData.get("apiV3Key")),
        current.wechatPay.apiV3Key,
        bool(formData, "clearApiV3Key")
      ),
      merchantPrivateKey: finalSecret(
        text(formData.get("merchantPrivateKey")),
        current.wechatPay.merchantPrivateKey,
        bool(formData, "clearMerchantPrivateKey")
      ),
      merchantCertificateSerial: text(formData.get("merchantCertificateSerial")),
      platformCertificate: finalSecret(
        text(formData.get("platformCertificate")),
        current.wechatPay.platformCertificate,
        bool(formData, "clearPlatformCertificate")
      ),
      currency,
      ...qrCode,
      paymentInstructions: text(formData.get("paymentInstructions")),
      paymentProofMode: paymentProofMode(text(formData.get("paymentProofMode")))
    }
  }, "update_wechat_pay_settings");
}

export async function testStripeConnection() {
  await requireSuperAdmin("/admin/payments/stripe");

  const settings = await getPaymentSettings();
  if (!settings.stripe.secretKey) {
    return { ok: false, error: "請先保存 Stripe Secret Key。" };
  }

  try {
    const response = await fetch("https://api.stripe.com/v1/account", {
      headers: {
        authorization: `Bearer ${settings.stripe.secretKey}`
      }
    });
    const payload = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;

    return response.ok
      ? { ok: true }
      : { ok: false, error: payload?.error?.message || "Stripe 連線測試失敗。" };
  } catch {
    return { ok: false, error: "Stripe 連線測試失敗。" };
  }
}

export async function testPaypalConnection() {
  await requireSuperAdmin("/admin/payments/paypal");

  const settings = await getPaymentSettings();
  if (!settings.paypal.clientId || !settings.paypal.clientSecret) {
    return { ok: false, error: "請先保存 PayPal Client ID 和 Client Secret。" };
  }

  try {
    const baseUrl = settings.paypal.mode === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
    const response = await fetch(`${baseUrl}/v1/oauth2/token`, {
      method: "POST",
      headers: {
        authorization: `Basic ${Buffer.from(`${settings.paypal.clientId}:${settings.paypal.clientSecret}`).toString("base64")}`,
        "content-type": "application/x-www-form-urlencoded"
      },
      body: "grant_type=client_credentials"
    });
    const payload = (await response.json().catch(() => null)) as { error_description?: string; error?: string } | null;

    return response.ok
      ? { ok: true }
      : { ok: false, error: payload?.error_description || payload?.error || "PayPal 連線測試失敗。" };
  } catch {
    return { ok: false, error: "PayPal 連線測試失敗。" };
  }
}

export async function testAlipayConnection() {
  await requireSuperAdmin("/admin/payments/alipay");
  return { ok: false, error: "支付宝 API 测试暂未启用；manual_qr 模式可直接保存二维码配置。" };
}

export async function testWechatPayConnection() {
  await requireSuperAdmin("/admin/payments/wechat-pay");
  return { ok: false, error: "微信支付 API 测试暂未启用；manual_qr 模式可直接保存二维码配置。" };
}
