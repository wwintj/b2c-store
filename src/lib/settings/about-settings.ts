import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type AboutMapProvider = "google" | "amap" | "baidu" | "custom";

export type AboutMapSettings = {
  enabled: boolean;
  provider: AboutMapProvider;
  title: string;
  description: string;
  address: string;
  embedUrl: string;
  navigationUrl: string;
};

export const defaultAboutMapSettings: AboutMapSettings = {
  enabled: false,
  provider: "google",
  title: "我們的位置",
  description: "",
  address: "",
  embedUrl: "",
  navigationUrl: ""
};

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeProvider(value: unknown): AboutMapProvider {
  return value === "amap" || value === "baidu" || value === "custom"
    ? value
    : "google";
}

function normalizeAboutMapSettings(value: Prisma.JsonValue | undefined): AboutMapSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return defaultAboutMapSettings;
  }

  const record = value as Record<string, unknown>;

  return {
    enabled:
      typeof record.enabled === "boolean"
        ? record.enabled
        : defaultAboutMapSettings.enabled,
    provider: normalizeProvider(record.provider),
    title: readString(record.title) || defaultAboutMapSettings.title,
    description: readString(record.description),
    address: readString(record.address),
    embedUrl: readString(record.embedUrl),
    navigationUrl: readString(record.navigationUrl)
  };
}

export function buildMapUrls({
  provider,
  address,
  embedUrl,
  navigationUrl
}: Pick<AboutMapSettings, "provider" | "address" | "embedUrl" | "navigationUrl">) {
  const normalizedAddress = address.trim();
  const customEmbedUrl = embedUrl.trim();
  const customNavigationUrl = navigationUrl.trim();

  if (!normalizedAddress && !customEmbedUrl && !customNavigationUrl) {
    return {
      embedUrl: "",
      navigationUrl: "",
      providerLabel: providerLabel(provider)
    };
  }

  const encodedAddress = encodeURIComponent(normalizedAddress);
  const computedNavigationUrl =
    customNavigationUrl ||
    (provider === "google"
      ? `https://www.google.com/maps/search/?api=1&query=${encodedAddress}`
      : provider === "amap"
        ? `https://uri.amap.com/search?keyword=${encodedAddress}`
        : provider === "baidu"
          ? `https://map.baidu.com/search/${encodedAddress}`
          : normalizedAddress
            ? `https://www.google.com/maps/search/?api=1&query=${encodedAddress}`
            : "");
  const computedEmbedUrl =
    customEmbedUrl ||
    (provider === "google" && normalizedAddress
      ? `https://www.google.com/maps?q=${encodedAddress}&output=embed`
      : provider === "custom"
        ? customEmbedUrl
        : "");

  return {
    embedUrl: computedEmbedUrl,
    navigationUrl: computedNavigationUrl,
    providerLabel: providerLabel(provider)
  };
}

function providerLabel(provider: AboutMapProvider) {
  if (provider === "amap") return "高德地圖";
  if (provider === "baidu") return "百度地圖";
  if (provider === "custom") return "自定義地圖";
  return "Google Maps";
}

export async function getAboutMapSettings() {
  noStore();

  try {
    const setting = await prisma.systemSetting.findUnique({
      where: {
        key: "about_map_settings"
      }
    });

    return normalizeAboutMapSettings(setting?.value);
  } catch {
    return defaultAboutMapSettings;
  }
}
