"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { isCurrencyCode, supportedCurrencyCodes, type CurrencyCode } from "@/lib/currency";
import { prisma } from "@/lib/prisma";
import type { CurrencySettings } from "@/lib/settings/currency-settings";

export async function updateCurrencySettings(formData: FormData) {
  await requireSuperAdmin("/admin/settings/currency");
  const enabled = formData.getAll("enabledCurrencies").map(String).filter(isCurrencyCode);
  const enabledCurrencies: CurrencyCode[] = ["USD", ...enabled.filter((code) => code !== "USD")];
  const defaultInput = String(formData.get("defaultCurrency") ?? "USD").toUpperCase();
  const defaultCurrency = isCurrencyCode(defaultInput) && enabledCurrencies.includes(defaultInput) ? defaultInput : "USD";
  const rates = {} as Record<CurrencyCode, number>;
  for (const code of supportedCurrencyCodes) {
    const rate = code === "USD" ? 1 : Number(formData.get(`rate_${code}`));
    if (!Number.isFinite(rate) || rate <= 0) return { ok: false, error: `invalid_rate:${code}` };
    rates[code] = rate;
  }
  const settings: CurrencySettings = { baseCurrency: "USD", defaultCurrency, enabledCurrencies, rates, updatedAt: new Date().toISOString() };
  await prisma.systemSetting.upsert({
    where: { key: "currency_settings" },
    update: { value: settings, description: "Manual storefront currency and USD exchange-rate settings." },
    create: { key: "currency_settings", value: settings, description: "Manual storefront currency and USD exchange-rate settings." }
  });
  await writeAuditLog({ action: "update_currency_settings", entityType: "settings", entityId: "currency_settings", entityLabel: "货币与汇率", after: settings });
  revalidatePath("/admin/settings/currency");
  revalidatePath("/", "layout");
  return { ok: true };
}
