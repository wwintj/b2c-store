import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import { decryptSecret } from "@/lib/security/secret-crypto";
import { prisma } from "@/lib/prisma";

export type StripeMode = "test" | "live";
export type PaypalMode = "sandbox" | "live";
export type ChinaPayMode = "disabled" | "manual_qr" | "api";
export type ChinaPayEnvironment = "sandbox" | "production";
export type PaymentProofMode = "required" | "optional" | "disabled";

export type PaymentSettings = {
  stripe: {
    enabled: boolean;
    mode: StripeMode;
    secretKey: string;
    publishableKey: string;
    webhookSecret: string;
    currency: string;
  };
  paypal: {
    enabled: boolean;
    mode: PaypalMode;
    clientId: string;
    clientSecret: string;
    currency: string;
  };
  alipay: {
    enabled: boolean;
    mode: ChinaPayMode;
    environment: ChinaPayEnvironment;
    appId: string;
    appPrivateKey: string;
    alipayPublicKey: string;
    gatewayUrl: string;
    currency: string;
    qrCodeUrl: string;
    qrCodeOriginalFileName: string;
    qrCodeStoredFileName: string;
    qrCodeMimeType: string;
    qrCodeSize: number | null;
    paymentInstructions: string;
    paymentProofMode: PaymentProofMode;
  };
  wechatPay: {
    enabled: boolean;
    mode: ChinaPayMode;
    environment: ChinaPayEnvironment;
    appId: string;
    mchId: string;
    apiV3Key: string;
    merchantPrivateKey: string;
    merchantCertificateSerial: string;
    platformCertificate: string;
    currency: string;
    qrCodeUrl: string;
    qrCodeOriginalFileName: string;
    qrCodeStoredFileName: string;
    qrCodeMimeType: string;
    qrCodeSize: number | null;
    paymentInstructions: string;
    paymentProofMode: PaymentProofMode;
  };
};

export const defaultPaymentSettings: PaymentSettings = {
  stripe: {
    enabled: false,
    mode: "test",
    secretKey: "",
    publishableKey: "",
    webhookSecret: "",
    currency: "USD"
  },
  paypal: {
    enabled: false,
    mode: "sandbox",
    clientId: "",
    clientSecret: "",
    currency: "USD"
  },
  alipay: {
    enabled: false,
    mode: "manual_qr",
    environment: "production",
    appId: "",
    appPrivateKey: "",
    alipayPublicKey: "",
    gatewayUrl: "https://openapi.alipay.com/gateway.do",
    currency: "CNY",
    qrCodeUrl: "",
    qrCodeOriginalFileName: "",
    qrCodeStoredFileName: "",
    qrCodeMimeType: "",
    qrCodeSize: null,
    paymentInstructions: "",
    paymentProofMode: "optional"
  },
  wechatPay: {
    enabled: false,
    mode: "manual_qr",
    environment: "production",
    appId: "",
    mchId: "",
    apiV3Key: "",
    merchantPrivateKey: "",
    merchantCertificateSerial: "",
    platformCertificate: "",
    currency: "CNY",
    qrCodeUrl: "",
    qrCodeOriginalFileName: "",
    qrCodeStoredFileName: "",
    qrCodeMimeType: "",
    qrCodeSize: null,
    paymentInstructions: "",
    paymentProofMode: "optional"
  }
};

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function readNullableNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function readSecret(value: unknown) {
  const text = readString(value);
  if (!text) return "";

  try {
    return decryptSecret(text);
  } catch {
    return "";
  }
}

function readStripeMode(value: unknown): StripeMode {
  return value === "live" ? "live" : "test";
}

function readPaypalMode(value: unknown): PaypalMode {
  return value === "live" ? "live" : "sandbox";
}

function readChinaPayMode(value: unknown): ChinaPayMode {
  return value === "disabled" || value === "api" ? value : "manual_qr";
}

function readChinaPayEnvironment(value: unknown): ChinaPayEnvironment {
  return value === "sandbox" ? "sandbox" : "production";
}

function readPaymentProofMode(value: unknown): PaymentProofMode {
  return value === "required" || value === "disabled" ? value : "optional";
}

function normalizePaymentSettings(value: Prisma.JsonValue | undefined): PaymentSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return defaultPaymentSettings;
  }

  const record = value as Record<string, unknown>;
  const stripe = typeof record.stripe === "object" && record.stripe && !Array.isArray(record.stripe)
    ? (record.stripe as Record<string, unknown>)
    : {};
  const paypal = typeof record.paypal === "object" && record.paypal && !Array.isArray(record.paypal)
    ? (record.paypal as Record<string, unknown>)
    : {};
  const alipay = typeof record.alipay === "object" && record.alipay && !Array.isArray(record.alipay)
    ? (record.alipay as Record<string, unknown>)
    : {};
  const wechatPay = typeof record.wechatPay === "object" && record.wechatPay && !Array.isArray(record.wechatPay)
    ? (record.wechatPay as Record<string, unknown>)
    : {};

  return {
    stripe: {
      enabled: typeof stripe.enabled === "boolean" ? stripe.enabled : false,
      mode: readStripeMode(stripe.mode),
      secretKey: readSecret(stripe.secretKey),
      publishableKey: readString(stripe.publishableKey),
      webhookSecret: readSecret(stripe.webhookSecret),
      currency: readString(stripe.currency).toUpperCase() || "USD"
    },
    paypal: {
      enabled: typeof paypal.enabled === "boolean" ? paypal.enabled : false,
      mode: readPaypalMode(paypal.mode),
      clientId: readString(paypal.clientId),
      clientSecret: readSecret(paypal.clientSecret),
      currency: readString(paypal.currency).toUpperCase() || "USD"
    },
    alipay: {
      enabled: typeof alipay.enabled === "boolean" ? alipay.enabled : false,
      mode: readChinaPayMode(alipay.mode),
      environment: readChinaPayEnvironment(alipay.environment),
      appId: readString(alipay.appId),
      appPrivateKey: readSecret(alipay.appPrivateKey),
      alipayPublicKey: readSecret(alipay.alipayPublicKey),
      gatewayUrl: readString(alipay.gatewayUrl) || defaultPaymentSettings.alipay.gatewayUrl,
      currency: readString(alipay.currency).toUpperCase() || "CNY",
      qrCodeUrl: readString(alipay.qrCodeUrl),
      qrCodeOriginalFileName: readString(alipay.qrCodeOriginalFileName),
      qrCodeStoredFileName: readString(alipay.qrCodeStoredFileName),
      qrCodeMimeType: readString(alipay.qrCodeMimeType),
      qrCodeSize: readNullableNumber(alipay.qrCodeSize),
      paymentInstructions: readString(alipay.paymentInstructions),
      paymentProofMode: readPaymentProofMode(alipay.paymentProofMode)
    },
    wechatPay: {
      enabled: typeof wechatPay.enabled === "boolean" ? wechatPay.enabled : false,
      mode: readChinaPayMode(wechatPay.mode),
      environment: readChinaPayEnvironment(wechatPay.environment),
      appId: readString(wechatPay.appId),
      mchId: readString(wechatPay.mchId),
      apiV3Key: readSecret(wechatPay.apiV3Key),
      merchantPrivateKey: readSecret(wechatPay.merchantPrivateKey),
      merchantCertificateSerial: readString(wechatPay.merchantCertificateSerial),
      platformCertificate: readSecret(wechatPay.platformCertificate),
      currency: readString(wechatPay.currency).toUpperCase() || "CNY",
      qrCodeUrl: readString(wechatPay.qrCodeUrl),
      qrCodeOriginalFileName: readString(wechatPay.qrCodeOriginalFileName),
      qrCodeStoredFileName: readString(wechatPay.qrCodeStoredFileName),
      qrCodeMimeType: readString(wechatPay.qrCodeMimeType),
      qrCodeSize: readNullableNumber(wechatPay.qrCodeSize),
      paymentInstructions: readString(wechatPay.paymentInstructions),
      paymentProofMode: readPaymentProofMode(wechatPay.paymentProofMode)
    }
  };
}

export type PublicPaymentSettings = {
  stripe: Omit<PaymentSettings["stripe"], "secretKey" | "webhookSecret"> & {
    hasSecretKey: boolean;
    hasWebhookSecret: boolean;
  };
  paypal: Omit<PaymentSettings["paypal"], "clientSecret"> & {
    hasClientSecret: boolean;
  };
  alipay: Omit<PaymentSettings["alipay"], "appPrivateKey" | "alipayPublicKey"> & {
    hasAppPrivateKey: boolean;
    hasAlipayPublicKey: boolean;
  };
  wechatPay: Omit<PaymentSettings["wechatPay"], "apiV3Key" | "merchantPrivateKey" | "platformCertificate"> & {
    hasApiV3Key: boolean;
    hasMerchantPrivateKey: boolean;
    hasPlatformCertificate: boolean;
  };
};

export function toPublicPaymentSettings(settings: PaymentSettings): PublicPaymentSettings {
  return {
    stripe: {
      enabled: settings.stripe.enabled,
      mode: settings.stripe.mode,
      publishableKey: settings.stripe.publishableKey,
      currency: settings.stripe.currency,
      hasSecretKey: Boolean(settings.stripe.secretKey),
      hasWebhookSecret: Boolean(settings.stripe.webhookSecret)
    },
    paypal: {
      enabled: settings.paypal.enabled,
      mode: settings.paypal.mode,
      clientId: settings.paypal.clientId,
      currency: settings.paypal.currency,
      hasClientSecret: Boolean(settings.paypal.clientSecret)
    },
    alipay: {
      enabled: settings.alipay.enabled,
      mode: settings.alipay.mode,
      environment: settings.alipay.environment,
      appId: settings.alipay.appId,
      gatewayUrl: settings.alipay.gatewayUrl,
      currency: settings.alipay.currency,
      qrCodeUrl: settings.alipay.qrCodeUrl,
      qrCodeOriginalFileName: settings.alipay.qrCodeOriginalFileName,
      qrCodeStoredFileName: settings.alipay.qrCodeStoredFileName,
      qrCodeMimeType: settings.alipay.qrCodeMimeType,
      qrCodeSize: settings.alipay.qrCodeSize,
      paymentInstructions: settings.alipay.paymentInstructions,
      paymentProofMode: settings.alipay.paymentProofMode,
      hasAppPrivateKey: Boolean(settings.alipay.appPrivateKey),
      hasAlipayPublicKey: Boolean(settings.alipay.alipayPublicKey)
    },
    wechatPay: {
      enabled: settings.wechatPay.enabled,
      mode: settings.wechatPay.mode,
      environment: settings.wechatPay.environment,
      appId: settings.wechatPay.appId,
      mchId: settings.wechatPay.mchId,
      merchantCertificateSerial: settings.wechatPay.merchantCertificateSerial,
      currency: settings.wechatPay.currency,
      qrCodeUrl: settings.wechatPay.qrCodeUrl,
      qrCodeOriginalFileName: settings.wechatPay.qrCodeOriginalFileName,
      qrCodeStoredFileName: settings.wechatPay.qrCodeStoredFileName,
      qrCodeMimeType: settings.wechatPay.qrCodeMimeType,
      qrCodeSize: settings.wechatPay.qrCodeSize,
      paymentInstructions: settings.wechatPay.paymentInstructions,
      paymentProofMode: settings.wechatPay.paymentProofMode,
      hasApiV3Key: Boolean(settings.wechatPay.apiV3Key),
      hasMerchantPrivateKey: Boolean(settings.wechatPay.merchantPrivateKey),
      hasPlatformCertificate: Boolean(settings.wechatPay.platformCertificate)
    }
  };
}

export async function getPaymentSettings() {
  noStore();

  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: "payment.settings" }
    });

    return normalizePaymentSettings(setting?.value);
  } catch {
    return defaultPaymentSettings;
  }
}
