"use server";

import { revalidatePath } from "next/cache";
import type { Prisma } from "@prisma/client";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { defaultEmailSubscriptionSettings, getEmailSubscriptionSettings, subscriptionLocales } from "@/lib/settings/email-subscription-settings";

const placementFields = ["title", "description", "placeholder", "buttonText", "privacyText"] as const;
const messageFields = ["successMessage", "duplicateMessage", "errorMessage", "invalidEmailMessage"] as const;

function localizedFields(formData: FormData, group: "home" | "footer" | "blogPost", fallback: typeof defaultEmailSubscriptionSettings.home) {
  return Object.fromEntries(placementFields.map((field) => [field, Object.fromEntries(subscriptionLocales.map((locale) => [locale, String(formData.get(`${group}.${field}.${locale}`) ?? "").trim() || fallback[field][locale]]))]));
}

export async function saveEmailSubscriptionSettings(formData: FormData) {
  await requireSuperAdmin("/admin/marketing/email-subscription");
  const before = await getEmailSubscriptionSettings();
  const footerDisplayMode = formData.get("footerDisplayMode") === "compact" ? "compact" : "banner";
  const value = {
    enabled: formData.get("enabled") === "on",
    showOnHome: formData.get("showOnHome") === "on",
    showOnFooter: formData.get("showOnFooter") === "on",
    showOnBlogPost: formData.get("showOnBlogPost") === "on",
    requireDoubleOptIn: formData.get("requireDoubleOptIn") === "on",
    footerDisplayMode,
    home: localizedFields(formData, "home", defaultEmailSubscriptionSettings.home),
    footer: localizedFields(formData, "footer", defaultEmailSubscriptionSettings.footer),
    blogPost: localizedFields(formData, "blogPost", defaultEmailSubscriptionSettings.blogPost),
    messages: Object.fromEntries(messageFields.map((field) => [field, Object.fromEntries(subscriptionLocales.map((locale) => [locale, String(formData.get(`messages.${field}.${locale}`) ?? "").trim() || defaultEmailSubscriptionSettings.messages[field][locale]]))]))
  } as Prisma.InputJsonValue;

  await prisma.systemSetting.upsert({
    where: { key: "email_subscription_settings" },
    update: { value, description: "Controls storefront email subscription collection and presentation." },
    create: { key: "email_subscription_settings", value, description: "Controls storefront email subscription collection and presentation." }
  });
  await writeAuditLog({ action: "update_email_subscription_settings", entityType: "settings", entityId: "email_subscription_settings", before, after: value });
  // The subscription footer is rendered across the storefront, including prebuilt locale routes.
  revalidatePath("/", "layout");
  revalidatePath("/admin/marketing/email-subscription");
  return { ok: true } as const;
}
