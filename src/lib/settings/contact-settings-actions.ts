"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import {
  defaultContactSettings
} from "@/lib/settings/contact-settings";

function readString(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

export async function updateContactSettings(formData: FormData) {
  await requireSuperAdmin("/admin/contact");

  const formEnabled = readString(formData.get("formEnabled")) === "true";
  const notificationEnabled = readString(formData.get("notificationEnabled")) === "true";
  const recipientEmail = readString(formData.get("recipientEmail"));
  const companyName = readString(formData.get("companyName"));
  const contactEmail = readString(formData.get("contactEmail"));
  const phone = readString(formData.get("phone"));
  const whatsapp = readString(formData.get("whatsapp"));
  const wechat = readString(formData.get("wechat"));
  const address = readString(formData.get("address"));
  const businessHours = readString(formData.get("businessHours"));
  const successMessage =
    readString(formData.get("successMessage")) || defaultContactSettings.successMessage;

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
        phone,
        whatsapp,
        wechat,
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
        phone,
        whatsapp,
        wechat,
        address,
        businessHours,
        successMessage
      },
      description: "Controls storefront contact page profile and form behavior."
    }
  });

  revalidatePath("/admin/contact");
  revalidatePath("/contact-us");

  return {
    ok: true
  };
}
