import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import { decryptSecret } from "@/lib/security/secret-crypto";
import { prisma } from "@/lib/prisma";

export type StripeMode = "test" | "live";
export type PaypalMode = "sandbox" | "live";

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
  }
};

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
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
