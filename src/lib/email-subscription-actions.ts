"use server";

import { randomBytes } from "crypto";
import { Prisma } from "@prisma/client";
import { headers } from "next/headers";
import { auth } from "@/auth";
import { isLocale } from "@/i18n/routing";
import { getClientIp, getUserAgent } from "@/lib/auth/request-info";
import { allowEmailSubscriptionAttempt } from "@/lib/email-subscription-rate-limit";
import { prisma } from "@/lib/prisma";
import { getEmailSubscriptionSettings } from "@/lib/settings/email-subscription-settings";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const token = () => randomBytes(32).toString("hex");
const clean = (value: FormDataEntryValue | null, max = 500) => String(value ?? "").trim().slice(0, max);

export async function subscribeToEmailList(formData: FormData) {
  const settings = await getEmailSubscriptionSettings();
  if (!settings.enabled) return { ok: false, code: "disabled" } as const;
  if (clean(formData.get("website"))) return { ok: true, code: "subscribed" } as const;

  const email = clean(formData.get("email"), 320);
  const normalizedEmail = email.toLowerCase();
  if (!emailPattern.test(normalizedEmail)) return { ok: false, code: "invalid_email" } as const;

  const requestHeaders = await headers();
  const ipAddress = getClientIp(requestHeaders);
  if (!allowEmailSubscriptionAttempt(ipAddress)) return { ok: false, code: "rate_limited" } as const;

  const localeValue = clean(formData.get("locale"), 8);
  const locale = isLocale(localeValue) ? localeValue : null;
  const session = await auth();
  const status = settings.requireDoubleOptIn ? "pending" : "confirmed";
  const now = new Date();
  try {
    const existing = await prisma.emailSubscriber.findUnique({ where: { normalizedEmail } });

    if (existing && existing.status !== "unsubscribed") return { ok: true, code: "duplicate" } as const;

    const data = {
    email, status, locale, source: clean(formData.get("source"), 80) || null,
    sourcePath: clean(formData.get("sourcePath")) || null, sourcePostId: clean(formData.get("sourcePostId"), 191) || null,
    userId: session?.user?.id || null, confirmedAt: status === "confirmed" ? now : null,
    unsubscribedAt: null, ipAddress: ipAddress === "unknown" ? null : ipAddress.slice(0, 191), userAgent: getUserAgent(requestHeaders)
  };

    if (existing) {
      await prisma.emailSubscriber.update({ where: { id: existing.id }, data: { ...data, unsubscribeToken: token() } });
    } else {
      await prisma.emailSubscriber.create({ data: { ...data, normalizedEmail, unsubscribeToken: token(), confirmToken: settings.requireDoubleOptIn ? token() : null } });
    }
    return { ok: true, code: status === "pending" ? "pending" : "subscribed" } as const;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ok: true, code: "duplicate" } as const;
    }
    return { ok: false, code: "server_error" } as const;
  }
}

export async function unsubscribeEmailSubscriber(formData: FormData) {
  const unsubscribeToken = clean(formData.get("token"), 128);
  if (!unsubscribeToken) return { ok: false, code: "invalid_token" } as const;
  try {
    const result = await prisma.emailSubscriber.updateMany({
      where: { unsubscribeToken },
      data: { status: "unsubscribed", unsubscribedAt: new Date() }
    });
    return result.count ? { ok: true, code: "unsubscribed" } as const : { ok: false, code: "invalid_token" } as const;
  } catch {
    return { ok: false, code: "server_error" } as const;
  }
}
