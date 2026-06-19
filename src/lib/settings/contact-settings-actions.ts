"use server";

import { revalidatePath } from "next/cache";
import { deleteContactImage, saveContactImage } from "@/lib/contact-storage";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { prisma } from "@/lib/prisma";
import {
  defaultContactSettings,
  getContactSettings
} from "@/lib/settings/contact-settings";
import { sanitizeDialCode, sanitizePhoneDigits } from "@/lib/country-calling-codes";

function readString(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

export async function updateContactSettings(formData: FormData) {
  await requireSuperAdmin("/admin/content/contact-us");

  const currentSettings = await getContactSettings();
  const formEnabled = readString(formData.get("formEnabled")) === "true";
  const notificationEnabled = readString(formData.get("notificationEnabled")) === "true";
  const recipientEmail = readString(formData.get("recipientEmail"));
  const companyName = readString(formData.get("companyName"));
  const contactEmail = readString(formData.get("contactEmail"));
  const phoneCountryCode = sanitizeDialCode(readString(formData.get("phoneCountryCode")));
  const phoneNumber = readString(formData.get("phoneNumber"));
  const phone = phoneNumber ? `${phoneCountryCode} ${phoneNumber}` : "";
  const showFloatingPhone = readString(formData.get("showFloatingPhone")) === "true";
  const whatsappCountryCode = sanitizeDialCode(readString(formData.get("whatsappCountryCode")));
  const whatsappNumber = readString(formData.get("whatsappNumber"));
  const whatsappMessage = readString(formData.get("whatsappMessage"));
  const whatsapp = whatsappNumber ? `${whatsappCountryCode} ${whatsappNumber}` : "";
  const showFloatingWhatsapp = readString(formData.get("showFloatingWhatsapp")) === "true";
  const wechatId = readString(formData.get("wechatId"));
  const showFloatingWechat = readString(formData.get("showFloatingWechat")) === "true";
  const address = readString(formData.get("address"));
  const businessHours = readString(formData.get("businessHours"));
  const successMessage =
    readString(formData.get("successMessage")) || defaultContactSettings.successMessage;
  const clearWechatQr = readString(formData.get("clearWechatQr")) === "true";
  const qrFile = formData.get("wechatQr");

  let wechatQrUrl = currentSettings.wechatQrUrl;
  let wechatQrOriginalFileName = currentSettings.wechatQrOriginalFileName;
  let wechatQrStoredFileName = currentSettings.wechatQrStoredFileName;
  let wechatQrMimeType = currentSettings.wechatQrMimeType;
  let wechatQrSize = currentSettings.wechatQrSize;

  if (clearWechatQr && wechatQrUrl) {
    await deleteContactImage(wechatQrUrl);
    wechatQrUrl = "";
    wechatQrOriginalFileName = "";
    wechatQrStoredFileName = "";
    wechatQrMimeType = "";
    wechatQrSize = null;
  }

  if (qrFile instanceof File && qrFile.name && qrFile.size > 0) {
    let uploadedQr: Awaited<ReturnType<typeof saveContactImage>>;
    try {
      uploadedQr = await saveContactImage(qrFile);
    } catch {
      return {
        ok: false,
        error: "invalid_wechat_qr"
      };
    }
    if (wechatQrUrl) {
      await deleteContactImage(wechatQrUrl);
    }
    wechatQrUrl = uploadedQr.url;
    wechatQrOriginalFileName = uploadedQr.originalFileName;
    wechatQrStoredFileName = uploadedQr.storedFileName;
    wechatQrMimeType = uploadedQr.mimeType;
    wechatQrSize = uploadedQr.size;
  }

  await prisma.systemSetting.upsert({
    where: {
      key: "contact_settings"
    },
    update: {
      value: {
        formEnabled,
        notificationEnabled,
        recipientEmail,
        companyName,
        contactEmail,
        phoneCountryCode,
        phoneNumber,
        phone,
        showFloatingPhone,
        whatsappCountryCode,
        whatsappNumber: sanitizePhoneDigits(whatsappNumber),
        whatsappMessage,
        whatsapp,
        showFloatingWhatsapp,
        wechatId,
        wechatQrUrl,
        wechatQrOriginalFileName,
        wechatQrStoredFileName,
        wechatQrMimeType,
        wechatQrSize,
        wechat: wechatId,
        showFloatingWechat,
        address,
        businessHours,
        successMessage
      },
      description: "Controls storefront contact page profile and form behavior."
    },
    create: {
      key: "contact_settings",
      value: {
        formEnabled,
        notificationEnabled,
        recipientEmail,
        companyName,
        contactEmail,
        phoneCountryCode,
        phoneNumber,
        phone,
        showFloatingPhone,
        whatsappCountryCode,
        whatsappNumber: sanitizePhoneDigits(whatsappNumber),
        whatsappMessage,
        whatsapp,
        showFloatingWhatsapp,
        wechatId,
        wechatQrUrl,
        wechatQrOriginalFileName,
        wechatQrStoredFileName,
        wechatQrMimeType,
        wechatQrSize,
        wechat: wechatId,
        showFloatingWechat,
        address,
        businessHours,
        successMessage
      },
      description: "Controls storefront contact page profile and form behavior."
    }
  });

  revalidatePath("/admin/content/contact-us");
  revalidatePath("/contact-us");
  revalidatePath("/");
  revalidatePath("/products");
  revalidatePath("/about-us");

  await writeAuditLog({
    action: "update_contact_settings",
    entityType: "settings",
    entityId: "contact_settings",
    entityLabel: "聯絡我們設定",
    before: {
      formEnabled: currentSettings.formEnabled,
      notificationEnabled: currentSettings.notificationEnabled,
      companyName: currentSettings.companyName,
      contactEmail: currentSettings.contactEmail,
      hasWechatQr: Boolean(currentSettings.wechatQrUrl)
    },
    after: {
      formEnabled,
      notificationEnabled,
      recipientEmail,
      companyName,
      contactEmail,
      phoneCountryCode,
      phoneNumber,
      showFloatingPhone,
      whatsappCountryCode,
      whatsappNumber: sanitizePhoneDigits(whatsappNumber),
      showFloatingWhatsapp,
      wechatId,
      hasWechatQr: Boolean(wechatQrUrl),
      showFloatingWechat,
      address,
      businessHours,
      successMessage
    }
  });

  return {
    ok: true
  };
}
