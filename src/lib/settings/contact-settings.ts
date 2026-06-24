import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type ContactSettings = {
  formEnabled: boolean;
  notificationEnabled: boolean;
  recipientEmail: string;
  companyName: string;
  contactEmail: string;
  phoneCountryCode: string;
  phoneNumber: string;
  phone: string;
  showFloatingPhone: boolean;
  whatsappCountryCode: string;
  whatsappNumber: string;
  whatsappMessage: string;
  whatsapp: string;
  showFloatingWhatsapp: boolean;
  wechatId: string;
  wechatQrUrl: string;
  wechatQrOriginalFileName: string;
  wechatQrStoredFileName: string;
  wechatQrMimeType: string;
  wechatQrSize: number | null;
  wechat: string;
  showFloatingWechat: boolean;
  address: string;
  businessHours: string;
  successMessage: string;
};

export const defaultContactSettings: ContactSettings = {
  formEnabled: true,
  notificationEnabled: false,
  recipientEmail: "",
  companyName: "",
  contactEmail: "",
  phoneCountryCode: "+86",
  phoneNumber: "",
  phone: "",
  showFloatingPhone: false,
  whatsappCountryCode: "+86",
  whatsappNumber: "",
  whatsappMessage: "",
  whatsapp: "",
  showFloatingWhatsapp: false,
  wechatId: "",
  wechatQrUrl: "",
  wechatQrOriginalFileName: "",
  wechatQrStoredFileName: "",
  wechatQrMimeType: "",
  wechatQrSize: null,
  wechat: "",
  showFloatingWechat: false,
  address: "",
  businessHours: "",
  successMessage: "您的留言已提交，我們會盡快聯絡您。"
};

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function readNullableNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function normalizeContactSettings(value: Prisma.JsonValue | undefined): ContactSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return defaultContactSettings;
  }

  const record = value as Record<string, unknown>;

  return {
    formEnabled:
      typeof record.formEnabled === "boolean"
        ? record.formEnabled
        : defaultContactSettings.formEnabled,
    notificationEnabled:
      typeof record.notificationEnabled === "boolean"
        ? record.notificationEnabled
        : defaultContactSettings.notificationEnabled,
    recipientEmail: readString(record.recipientEmail),
    companyName: readString(record.companyName),
    contactEmail: readString(record.contactEmail),
    phoneCountryCode:
      typeof record.phoneCountryCode === "string"
        ? readString(record.phoneCountryCode)
        : defaultContactSettings.phoneCountryCode,
    phoneNumber: readString(record.phoneNumber) || readString(record.phone),
    phone: readString(record.phone),
    showFloatingPhone:
      typeof record.showFloatingPhone === "boolean"
        ? record.showFloatingPhone
        : defaultContactSettings.showFloatingPhone,
    whatsappCountryCode:
      typeof record.whatsappCountryCode === "string"
        ? readString(record.whatsappCountryCode)
        : defaultContactSettings.whatsappCountryCode,
    whatsappNumber: readString(record.whatsappNumber) || readString(record.whatsapp),
    whatsappMessage: readString(record.whatsappMessage),
    whatsapp: readString(record.whatsapp),
    showFloatingWhatsapp:
      typeof record.showFloatingWhatsapp === "boolean"
        ? record.showFloatingWhatsapp
        : defaultContactSettings.showFloatingWhatsapp,
    wechatId: readString(record.wechatId) || readString(record.wechat),
    wechatQrUrl: readString(record.wechatQrUrl),
    wechatQrOriginalFileName: readString(record.wechatQrOriginalFileName),
    wechatQrStoredFileName: readString(record.wechatQrStoredFileName),
    wechatQrMimeType: readString(record.wechatQrMimeType),
    wechatQrSize: readNullableNumber(record.wechatQrSize),
    wechat: readString(record.wechat) || readString(record.wechatId),
    showFloatingWechat:
      typeof record.showFloatingWechat === "boolean"
        ? record.showFloatingWechat
        : defaultContactSettings.showFloatingWechat,
    address: readString(record.address),
    businessHours: readString(record.businessHours),
    successMessage:
      readString(record.successMessage) || defaultContactSettings.successMessage
  };
}

export async function getContactSettings() {
  noStore();

  try {
    const setting = await prisma.systemSetting.findUnique({
      where: {
        key: "contact_settings"
      }
    });

    return normalizeContactSettings(setting?.value);
  } catch {
    return defaultContactSettings;
  }
}
