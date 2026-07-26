"use server";

import { revalidatePath } from "next/cache";
import type { Prisma } from "@prisma/client";
import { deleteContactImage } from "@/lib/contact-storage";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { routing, type Locale } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";
import {
  getContactSettings,
  mergeContactChannelSettings,
  mergeContactPageSettings,
  mergeFloatingContactSettings,
  type ContactPageLocaleSettings,
  type ContactPageSettings,
  type ContactSettings,
  type FloatingContactSettings
} from "@/lib/settings/contact-settings";
import { sanitizeDialCode, sanitizePhoneDigits } from "@/lib/country-calling-codes";

type ContactSettingsResult = { ok: true; message: string } | { ok: false; message: string };

function readString(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function readLimited(formData: FormData, name: string, maxLength: number) {
  return readString(formData.get(name)).slice(0, maxLength);
}

function readEnabled(formData: FormData, name: string) {
  return readString(formData.get(name)) === "true";
}

function isValidEmail(value: string) {
  return !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isValidPhone(value: string) {
  return !value || /^[\d\s()+.-]{4,30}$/.test(value);
}

function localeField(locale: Locale, name: string) {
  return `${locale}_${name}`;
}

function readLocaleSettings(formData: FormData, locale: Locale): ContactPageLocaleSettings {
  const field = (name: string, maxLength: number) => readLimited(formData, localeField(locale, name), maxLength);
  return {
    title: field("title", 180),
    subtitle: field("subtitle", 300),
    body: field("body", 10000),
    formTitle: field("formTitle", 180),
    formDescription: field("formDescription", 1000),
    successMessage: field("successMessage", 1000),
    mapTitle: field("mapTitle", 180),
    mapDescription: field("mapDescription", 1000),
    seoTitle: field("seoTitle", 180),
    focusKeyword: field("focusKeyword", 180),
    metaDescription: field("metaDescription", 500),
    ogTitle: field("ogTitle", 180),
    ogDescription: field("ogDescription", 500),
    ogImageUrl: field("ogImageUrl", 1000)
  };
}

function toJson(settings: ContactSettings) {
  return settings as unknown as Prisma.InputJsonValue;
}

async function persistContactSettings(settings: ContactSettings) {
  await prisma.systemSetting.upsert({
    where: { key: "contact_settings" },
    update: {
      value: toJson(settings),
      description: "Controls contact page content, shared contact channels and floating contact behavior."
    },
    create: {
      key: "contact_settings",
      value: toJson(settings),
      description: "Controls contact page content, shared contact channels and floating contact behavior."
    }
  });
  for (const path of [
    "/admin/content/contact-us",
    "/admin/settings/contact-channels",
    "/admin/settings/floating-contact",
    "/contact-us",
    "/",
    "/products",
    "/about-us"
  ]) revalidatePath(path);
  revalidatePath("/", "layout");
}

export async function updateContactPageSettings(formData: FormData): Promise<ContactSettingsResult> {
  await requireSuperAdmin("/admin/content/contact-us");
  const current = await getContactSettings();
  const locales = Object.fromEntries(
    routing.locales.map((locale) => [locale, readLocaleSettings(formData, locale)])
  ) as Record<Locale, ContactPageLocaleSettings>;
  const defaultLocaleValue = readString(formData.get("defaultLocale"));
  const page: ContactPageSettings = {
    enabled: readEnabled(formData, "pageEnabled"),
    defaultLocale: routing.locales.includes(defaultLocaleValue as Locale)
      ? defaultLocaleValue as Locale
      : current.page.defaultLocale,
    formEnabled: readEnabled(formData, "formEnabled"),
    mapEnabled: readEnabled(formData, "mapEnabled"),
    fields: {
      showCompanyName: readEnabled(formData, "showCompanyName"),
      requireCompanyName: readEnabled(formData, "showCompanyName") && readEnabled(formData, "requireCompanyName"),
      showPhone: readEnabled(formData, "showPhone"),
      requirePhone: readEnabled(formData, "showPhone") && readEnabled(formData, "requirePhone"),
      showSubject: readEnabled(formData, "showSubject"),
      requireSubject: readEnabled(formData, "showSubject") && readEnabled(formData, "requireSubject")
    },
    locales
  };

  if (!locales[page.defaultLocale].title || !locales[page.defaultLocale].successMessage) {
    return { ok: false, message: "默认语言的页面标题和成功提示不能为空。" };
  }

  const next = mergeContactPageSettings(current, page);
  try {
    await persistContactSettings(next);
    await writeAuditLog({
      action: "update_contact_page_settings",
      entityType: "settings",
      entityId: "contact_settings",
      entityLabel: "联系我们页面",
      before: { enabled: current.page.enabled, formEnabled: current.page.formEnabled, mapEnabled: current.page.mapEnabled },
      after: { enabled: page.enabled, formEnabled: page.formEnabled, mapEnabled: page.mapEnabled, defaultLocale: page.defaultLocale }
    });
    return { ok: true, message: "联系我们页面设置已保存。" };
  } catch {
    return { ok: false, message: "联系我们页面保存失败，请稍后再试。" };
  }
}

export async function updateContactChannelsSettings(formData: FormData): Promise<ContactSettingsResult> {
  await requireSuperAdmin("/admin/settings/contact-channels");
  const current = await getContactSettings();
  const contactEmail = readLimited(formData, "contactEmail", 320);
  const phoneCountryCode = sanitizeDialCode(readString(formData.get("phoneCountryCode")));
  const rawPhoneNumber = readLimited(formData, "phoneNumber", 40);
  const whatsappCountryCode = sanitizeDialCode(readString(formData.get("whatsappCountryCode")));
  const rawWhatsappNumber = readLimited(formData, "whatsappNumber", 40);
  if (!isValidEmail(contactEmail)) return { ok: false, message: "联系邮箱格式不正确。" };
  if (!isValidPhone(rawPhoneNumber)) return { ok: false, message: "联系电话格式不正确。" };
  if (!isValidPhone(rawWhatsappNumber)) return { ok: false, message: "WhatsApp 号码格式不正确。" };

  const phoneNumber = sanitizePhoneDigits(rawPhoneNumber);
  const whatsappNumber = sanitizePhoneDigits(rawWhatsappNumber);
  const nextQrUrl = readLimited(formData, "wechatQrUrl", 1000);
  const clearWechatQr = readEnabled(formData, "clearWechatQr");
  const wechatQrUrl = clearWechatQr ? "" : nextQrUrl;
  const oldQrToDelete = current.wechatQrUrl && current.wechatQrUrl !== wechatQrUrl && current.wechatQrUrl.startsWith("/uploads/contact/")
    ? current.wechatQrUrl
    : "";

  const country = readLimited(formData, "country", 160);
  const region = readLimited(formData, "region", 160);
  const city = readLimited(formData, "city", 160);
  const streetAddress = readLimited(formData, "streetAddress", 500);
  const postalCode = readLimited(formData, "postalCode", 40);
  const address = readLimited(formData, "address", 1000)
    || [streetAddress, city, region, postalCode, country].filter(Boolean).join(", ");
  const channels = {
    companyName: readLimited(formData, "companyName", 240),
    contactEmail,
    phoneCountryCode,
    phoneNumber,
    phone: phoneNumber ? `${phoneCountryCode} ${phoneNumber}` : "",
    whatsappCountryCode,
    whatsappNumber,
    whatsappMessage: readLimited(formData, "whatsappMessage", 1000),
    whatsapp: whatsappNumber ? `${whatsappCountryCode} ${whatsappNumber}` : "",
    wechatId: readLimited(formData, "wechatId", 200),
    wechat: readLimited(formData, "wechatId", 200),
    wechatQrUrl,
    wechatQrOriginalFileName: wechatQrUrl === current.wechatQrUrl ? current.wechatQrOriginalFileName : "",
    wechatQrStoredFileName: wechatQrUrl === current.wechatQrUrl ? current.wechatQrStoredFileName : "",
    wechatQrMimeType: wechatQrUrl === current.wechatQrUrl ? current.wechatQrMimeType : "",
    wechatQrSize: wechatQrUrl === current.wechatQrUrl ? current.wechatQrSize : null,
    address,
    country,
    region,
    city,
    streetAddress,
    postalCode,
    businessHours: readLimited(formData, "businessHours", 1000)
  };
  const next = mergeContactChannelSettings(current, channels);
  try {
    await persistContactSettings(next);
    if (oldQrToDelete) await deleteContactImage(oldQrToDelete);
    await writeAuditLog({
      action: "update_contact_channels_settings",
      entityType: "settings",
      entityId: "contact_settings",
      entityLabel: "全站联系方式",
      before: {
        companyName: current.companyName,
        contactEmail: current.contactEmail,
        hasPhone: Boolean(current.phoneNumber || current.phone),
        hasWhatsapp: Boolean(current.whatsappNumber || current.whatsapp),
        hasWechat: Boolean(current.wechatId || current.wechatQrUrl),
        address: current.address
      },
      after: {
        companyName: channels.companyName,
        contactEmail,
        hasPhone: Boolean(phoneNumber),
        hasWhatsapp: Boolean(whatsappNumber),
        hasWechat: Boolean(channels.wechatId || wechatQrUrl),
        address: channels.address
      }
    });
    return { ok: true, message: "全站联系方式已保存。" };
  } catch {
    return { ok: false, message: "联系方式保存失败，请稍后再试。" };
  }
}

export async function updateFloatingContactSettings(formData: FormData): Promise<ContactSettingsResult> {
  await requireSuperAdmin("/admin/settings/floating-contact");
  const current = await getContactSettings();
  const floating: FloatingContactSettings = {
    enabled: readEnabled(formData, "enabled"),
    desktopEnabled: readEnabled(formData, "desktopEnabled"),
    mobileEnabled: readEnabled(formData, "mobileEnabled"),
    position: readString(formData.get("position")) === "left" ? "left" : "right",
    phoneEnabled: readEnabled(formData, "phoneEnabled"),
    whatsappEnabled: readEnabled(formData, "whatsappEnabled"),
    wechatEnabled: readEnabled(formData, "wechatEnabled")
  };
  if (floating.enabled && !floating.desktopEnabled && !floating.mobileEnabled) {
    return { ok: false, message: "开启浮动按钮时，请至少选择桌面端或移动端。" };
  }
  if (floating.phoneEnabled && !sanitizePhoneDigits(current.phoneNumber || current.phone)) {
    return { ok: false, message: "请先在“联系方式”中填写有效联系电话，再开启电话按钮。" };
  }
  if (floating.whatsappEnabled && !sanitizePhoneDigits(current.whatsappNumber || current.whatsapp)) {
    return { ok: false, message: "请先在“联系方式”中填写有效 WhatsApp 号码。" };
  }
  if (floating.wechatEnabled && !current.wechatId && !current.wechatQrUrl) {
    return { ok: false, message: "请先在“联系方式”中填写微信号或选择微信二维码。" };
  }

  const next = mergeFloatingContactSettings(current, floating);
  try {
    await persistContactSettings(next);
    await writeAuditLog({
      action: "update_floating_contact_settings",
      entityType: "settings",
      entityId: "contact_settings",
      entityLabel: "浮动联系按钮",
      before: current.floating,
      after: floating
    });
    return { ok: true, message: "浮动联系按钮设置已保存。" };
  } catch {
    return { ok: false, message: "浮动联系按钮保存失败，请稍后再试。" };
  }
}
