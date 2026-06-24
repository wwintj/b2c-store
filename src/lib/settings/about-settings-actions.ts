"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { prisma } from "@/lib/prisma";
import {
  defaultAboutMapSettings,
  type AboutPageSettings,
  type AboutMapProvider
} from "@/lib/settings/about-settings";

function readString(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function readLimited(formData: FormData, name: string, maxLength: number) {
  return readString(formData.get(name)).slice(0, maxLength);
}

function readEnabled(formData: FormData, name: string) {
  return readString(formData.get(name)) === "true";
}

function isSafeUrl(value: string) {
  if (!value) return true;
  if (value.startsWith("/") && !value.startsWith("//")) return true;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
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

export async function updateAboutPageSettings(formData: FormData) {
  await requireSuperAdmin("/admin/about");

  const settings: AboutPageSettings = {
    seo: {
      title: readLimited(formData, "seoTitle", 180),
      description: readLimited(formData, "seoDescription", 500)
    },
    hero: {
      enabled: readEnabled(formData, "heroEnabled"),
      eyebrow: readLimited(formData, "heroEyebrow", 120),
      title: readLimited(formData, "heroTitle", 240),
      description: readLimited(formData, "heroDescription", 1000),
      imageUrl: readLimited(formData, "heroImageUrl", 1000),
      imageAlt: readLimited(formData, "heroImageAlt", 240)
    },
    intro: {
      enabled: readEnabled(formData, "introEnabled"),
      title: readLimited(formData, "introTitle", 240),
      content: readLimited(formData, "introContent", 10000),
      imageUrl: readLimited(formData, "introImageUrl", 1000),
      imageAlt: readLimited(formData, "introImageAlt", 240),
      imagePosition: readString(formData.get("introImagePosition")) === "left" ? "left" : "right"
    },
    missionVision: {
      enabled: readEnabled(formData, "missionVisionEnabled"),
      missionTitle: readLimited(formData, "missionTitle", 180),
      missionDescription: readLimited(formData, "missionDescription", 1000),
      visionTitle: readLimited(formData, "visionTitle", 180),
      visionDescription: readLimited(formData, "visionDescription", 1000),
      valuesTitle: readLimited(formData, "valuesTitle", 180),
      valuesDescription: readLimited(formData, "valuesDescription", 1000)
    },
    advantages: {
      enabled: readEnabled(formData, "advantagesEnabled"),
      title: readLimited(formData, "advantagesTitle", 240),
      description: readLimited(formData, "advantagesDescription", 1000),
      items: Array.from({ length: 6 }, (_, index) => ({
        title: readLimited(formData, `advantageTitle_${index}`, 180),
        description: readLimited(formData, `advantageDescription_${index}`, 1000),
        icon: readLimited(formData, `advantageIcon_${index}`, 40)
      })).filter((item) => item.title || item.description || item.icon)
    },
    stats: {
      enabled: readEnabled(formData, "statsEnabled"),
      items: Array.from({ length: 6 }, (_, index) => ({
        value: readLimited(formData, `statValue_${index}`, 80),
        label: readLimited(formData, `statLabel_${index}`, 180)
      })).filter((item) => item.value || item.label)
    },
    gallery: {
      enabled: readEnabled(formData, "galleryEnabled"),
      title: readLimited(formData, "galleryTitle", 240),
      description: readLimited(formData, "galleryDescription", 1000),
      items: Array.from({ length: 6 }, (_, index) => ({
        imageUrl: readLimited(formData, `galleryImageUrl_${index}`, 1000),
        imageAlt: readLimited(formData, `galleryImageAlt_${index}`, 240),
        title: readLimited(formData, `galleryTitle_${index}`, 180)
      })).filter((item) => item.imageUrl)
    },
    cta: {
      enabled: readEnabled(formData, "ctaEnabled"),
      title: readLimited(formData, "ctaTitle", 240),
      description: readLimited(formData, "ctaDescription", 1000),
      buttonText: readLimited(formData, "ctaButtonText", 120),
      buttonUrl: readLimited(formData, "ctaButtonUrl", 1000)
    }
  };

  const urls = [
    settings.hero.imageUrl,
    settings.intro.imageUrl,
    settings.cta.buttonUrl,
    ...settings.gallery.items.map((item) => item.imageUrl)
  ];
  if (urls.some((value) => !isSafeUrl(value))) {
    return { ok: false, message: "圖片或按鈕 URL 無效，請使用 http(s) 或站內 / 路徑。" };
  }

  await prisma.systemSetting.upsert({
    where: { key: "about_page_settings" },
    update: {
      value: settings,
      description: "Controls the fixed-template About Us page content and SEO."
    },
    create: {
      key: "about_page_settings",
      value: settings,
      description: "Controls the fixed-template About Us page content and SEO."
    }
  });

  await writeAuditLog({
    action: "update_about_page_settings",
    entityType: "settings",
    entityId: "about_page_settings",
    entityLabel: "關於我們頁面內容",
    after: settings
  });

  revalidatePath("/admin/about");
  revalidatePath("/about-us");
  revalidatePath("/[locale]/about-us", "page");

  return { ok: true, message: "關於我們頁面設定已保存。" };
}
