import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type ContactSettings = {
  formEnabled: boolean;
  notificationEnabled: boolean;
  recipientEmail: string;
  companyName: string;
  contactEmail: string;
  phone: string;
  whatsapp: string;
  wechat: string;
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
  phone: "",
  whatsapp: "",
  wechat: "",
  address: "",
  businessHours: "",
  successMessage: "您的留言已提交，我們會盡快聯絡您。"
};

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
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
    phone: readString(record.phone),
    whatsapp: readString(record.whatsapp),
    wechat: readString(record.wechat),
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
