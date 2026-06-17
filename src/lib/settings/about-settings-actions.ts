"use server";

import { requireSuperAdmin } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { prisma } from "@/lib/prisma";
import {
  defaultAboutMapSettings,
  type AboutMapProvider
} from "@/lib/settings/about-settings";

function readString(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function normalizeProvider(value: string): AboutMapProvider {
  return value === "amap" || value === "baidu" || value === "custom"
    ? value
    : "google";
}

export async function updateAboutMapSettings(formData: FormData) {
  await requireSuperAdmin("/admin/about");

  const enabled = readString(formData.get("enabled")) === "true";
  const provider = normalizeProvider(readString(formData.get("provider")));
  const title = readString(formData.get("title")) || defaultAboutMapSettings.title;
  const description = readString(formData.get("description"));
  const address = readString(formData.get("address"));
  const embedUrl = readString(formData.get("embedUrl"));
  const navigationUrl = readString(formData.get("navigationUrl"));

  await prisma.systemSetting.upsert({
    where: {
      key: "about_map_settings"
    },
    update: {
      value: {
        enabled,
        provider,
        title,
        description,
        address,
        embedUrl,
        navigationUrl
      },
      description: "Controls About Us page map visibility and provider settings."
    },
    create: {
      key: "about_map_settings",
      value: {
        enabled,
        provider,
        title,
        description,
        address,
        embedUrl,
        navigationUrl
      },
      description: "Controls About Us page map visibility and provider settings."
    }
  });

  await writeAuditLog({
    action: "update_about_settings",
    entityType: "settings",
    entityId: "about_map_settings",
    entityLabel: "關於我們地圖設定",
    after: {
      enabled,
      provider,
      title,
      description,
      address,
      embedUrl,
      navigationUrl
    }
  });

  return {
    ok: true
  };
}
