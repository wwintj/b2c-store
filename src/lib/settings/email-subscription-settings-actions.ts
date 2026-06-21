"use server";

import { revalidatePath } from "next/cache";
import type { Prisma } from "@prisma/client";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { defaultEmailSubscriptionSettings, getEmailSubscriptionSettings, subscriptionLocales } from "@/lib/settings/email-subscription-settings";

const textFields = ["title", "description", "placeholder", "buttonText", "successMessage", "duplicateMessage", "errorMessage", "privacyText"] as const;

export async function saveEmailSubscriptionSettings(formData: FormData) {
  await requireSuperAdmin("/admin/marketing/email-subscription");
  const before = await getEmailSubscriptionSettings();
  const localized = Object.fromEntries(textFields.map((field) => [field, Object.fromEntries(subscriptionLocales.map((locale) => [locale, String(formData.get(`${field}.${locale}`) ?? "").trim() || defaultEmailSubscriptionSettings[field][locale]]))]));
  const value = {
    enabled: formData.get("enabled") === "on", showOnHome: formData.get("showOnHome") === "on",
    showOnFooter: formData.get("showOnFooter") === "on", showOnBlogPost: formData.get("showOnBlogPost") === "on",
    requireDoubleOptIn: formData.get("requireDoubleOptIn") === "on", ...localized
  } as Prisma.InputJsonValue;
  await prisma.systemSetting.upsert({
    where: { key: "email_subscription_settings" },
    update: { value, description: "Controls storefront email subscription collection." },
    create: { key: "email_subscription_settings", value, description: "Controls storefront email subscription collection." }
  });
  await writeAuditLog({ action: "update_email_subscription_settings", entityType: "settings", entityId: "email_subscription_settings", before, after: value });
  ["/", "/blog", "/admin/marketing/email-subscription"].forEach((path) => revalidatePath(path));
  return { ok: true } as const;
}
