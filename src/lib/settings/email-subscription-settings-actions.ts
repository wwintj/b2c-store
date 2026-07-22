"use server";

import { revalidatePath } from "next/cache";
import type { Prisma } from "@prisma/client";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { defaultEmailSubscriptionSettings, getEmailSubscriptionSettings, normalizeEmailSubscriptionSettings, subscriptionLocales } from "@/lib/settings/email-subscription-settings";

const placementFields = ["title", "description", "placeholder", "buttonText", "privacyText"] as const;
const messageFields = ["successMessage", "duplicateMessage", "errorMessage", "invalidEmailMessage"] as const;

function localizedFields(formData: FormData, group: "home" | "footer" | "blogPost", fallback: typeof defaultEmailSubscriptionSettings.home) {
  return Object.fromEntries(placementFields.map((field) => [field, Object.fromEntries(subscriptionLocales.map((locale) => {
    const rawValue = formData.get(`${group}.${field}.${locale}`);
    const value = rawValue === null ? null : String(rawValue).trim();
    const allowEmpty = field === "description" || field === "privacyText";
    return [locale, value === null ? fallback[field][locale] : allowEmpty ? value : value || fallback[field][locale]];
  }))]));
}

export async function saveEmailSubscriptionSettings(formData: FormData) {
  await requireSuperAdmin("/admin/marketing/email-subscription");
  const before = await getEmailSubscriptionSettings();
  const requestedFooterMode = formData.get("footerDisplayMode");
  const footerDisplayMode = requestedFooterMode === "compact" || requestedFooterMode === "column" ? requestedFooterMode : "banner";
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
  return { ok: true, settings: normalizeEmailSubscriptionSettings(value as Prisma.JsonValue) } as const;
}

export async function resetEmailSubscriptionCopy() {
  await requireSuperAdmin("/admin/marketing/email-subscription");
  const before = await getEmailSubscriptionSettings();
  const value = {
    ...before,
    home: defaultEmailSubscriptionSettings.home,
    footer: defaultEmailSubscriptionSettings.footer,
    blogPost: defaultEmailSubscriptionSettings.blogPost,
    messages: defaultEmailSubscriptionSettings.messages
  } as Prisma.InputJsonValue;

  await prisma.systemSetting.upsert({
    where: { key: "email_subscription_settings" },
    update: { value, description: "Controls storefront email subscription collection and presentation." },
    create: { key: "email_subscription_settings", value, description: "Controls storefront email subscription collection and presentation." }
  });
  await writeAuditLog({
    action: "reset_email_subscription_copy",
    entityType: "settings",
    entityId: "email_subscription_settings",
    before: { home: before.home, footer: before.footer, blogPost: before.blogPost, messages: before.messages },
    after: { home: defaultEmailSubscriptionSettings.home, footer: defaultEmailSubscriptionSettings.footer, blogPost: defaultEmailSubscriptionSettings.blogPost, messages: defaultEmailSubscriptionSettings.messages }
  });
  revalidatePath("/", "layout");
  revalidatePath("/admin/marketing/email-subscription");
  return { ok: true, settings: normalizeEmailSubscriptionSettings(value as Prisma.JsonValue) } as const;
}
