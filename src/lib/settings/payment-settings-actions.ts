"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import {
  getPaymentSettings,
  type PaymentSettings,
  type PaypalMode,
  type StripeMode
} from "@/lib/settings/payment-settings";
import { canEncryptSecrets, encryptSecret } from "@/lib/security/secret-crypto";

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function bool(formData: FormData, key: string) {
  return text(formData.get(key)) === "true";
}

function finalSecret(next: string, current: string, clear: boolean) {
  if (clear) return "";
  return next || current;
}

function encrypt(value: string) {
  return value ? encryptSecret(value) : "";
}

function stripeMode(value: string): StripeMode {
  return value === "live" ? "live" : "test";
}

function paypalMode(value: string): PaypalMode {
  return value === "live" ? "live" : "sandbox";
}

async function save(settings: PaymentSettings) {
  if (
    (settings.stripe.secretKey ||
      settings.stripe.webhookSecret ||
      settings.paypal.clientSecret) &&
    !canEncryptSecrets()
  ) {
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
        }
      },
      description: "Controls Stripe and PayPal payment settings."
    }
  });

  revalidatePath("/admin/payments");
  revalidatePath("/admin/payments/stripe");
  revalidatePath("/admin/payments/paypal");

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
  });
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
  });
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
