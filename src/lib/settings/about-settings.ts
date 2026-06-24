import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type AboutMapProvider = "google" | "amap" | "baidu" | "custom";

export type AboutPageItem = {
  title: string;
  description: string;
  icon: string;
};

export type AboutPageStat = {
  value: string;
  label: string;
};

export type AboutPageGalleryItem = {
  imageUrl: string;
  imageAlt: string;
  title: string;
};

export type AboutPageSettings = {
  seo: {
    title: string;
    description: string;
  };
  hero: {
    enabled: boolean;
    eyebrow: string;
    title: string;
    description: string;
    imageUrl: string;
    imageAlt: string;
  };
  intro: {
    enabled: boolean;
    title: string;
    content: string;
    imageUrl: string;
    imageAlt: string;
    imagePosition: "left" | "right";
  };
  missionVision: {
    enabled: boolean;
    missionTitle: string;
    missionDescription: string;
    visionTitle: string;
    visionDescription: string;
    valuesTitle: string;
    valuesDescription: string;
  };
  advantages: {
    enabled: boolean;
    title: string;
    description: string;
    items: AboutPageItem[];
  };
  stats: {
    enabled: boolean;
    items: AboutPageStat[];
  };
  gallery: {
    enabled: boolean;
    title: string;
    description: string;
    items: AboutPageGalleryItem[];
  };
  cta: {
    enabled: boolean;
    title: string;
    description: string;
    buttonText: string;
    buttonUrl: string;
  };
};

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

export const defaultAboutPageSettings: AboutPageSettings = {
  seo: {
    title: "About Us",
    description: "Learn more about our company, products, service, and values."
  },
  hero: {
    enabled: true,
    eyebrow: "About Us",
    title: "Built for long-term customer relationships",
    description: "Reliable products, clear communication, and practical support.",
    imageUrl: "",
    imageAlt: ""
  },
  intro: {
    enabled: true,
    title: "Who We Are",
    content: "Write your company introduction here.",
    imageUrl: "",
    imageAlt: "",
    imagePosition: "right"
  },
  missionVision: {
    enabled: true,
    missionTitle: "Our Mission",
    missionDescription: "Deliver reliable products with clear service.",
    visionTitle: "Our Vision",
    visionDescription: "Become a trusted partner for customers around the world.",
    valuesTitle: "Our Values",
    valuesDescription: "Quality, transparency, and long-term support."
  },
  advantages: {
    enabled: true,
    title: "Why Choose Us",
    description: "Practical reasons customers choose to work with us.",
    items: [
      { title: "Quality Control", description: "Stable quality and clear product information.", icon: "Shield" },
      { title: "Fast Response", description: "Timely answers to product and service questions.", icon: "MessageCircle" },
      { title: "Global Support", description: "Practical support for customers in different markets.", icon: "Globe" }
    ]
  },
  stats: {
    enabled: false,
    items: [
      { value: "10+", label: "Years Experience" },
      { value: "30+", label: "Markets Served" },
      { value: "500+", label: "Products and Solutions" }
    ]
  },
  gallery: {
    enabled: false,
    title: "Company Gallery",
    description: "Share your office, factory, certificates, or team.",
    items: []
  },
  cta: {
    enabled: true,
    title: "Need more information?",
    description: "Contact us for product and service details.",
    buttonText: "Contact Us",
    buttonUrl: "/contact-us"
  }
};

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function readBoolean(value: unknown, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}

function readObject(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function normalizeItems<T>(value: unknown, normalize: (item: Record<string, unknown>) => T) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 6).map((item) => normalize(readObject(item)));
}

function normalizeAboutPageSettings(value: Prisma.JsonValue | undefined): AboutPageSettings | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const knownSections = ["seo", "hero", "intro", "missionVision", "advantages", "stats", "gallery", "cta"];
  if (!knownSections.some((key) => Object.keys(readObject(record[key])).length > 0)) return null;
  const seo = readObject(record.seo);
  const hero = readObject(record.hero);
  const intro = readObject(record.intro);
  const missionVision = readObject(record.missionVision);
  const advantages = readObject(record.advantages);
  const stats = readObject(record.stats);
  const gallery = readObject(record.gallery);
  const cta = readObject(record.cta);

  return {
    seo: {
      title: readString(seo.title),
      description: readString(seo.description)
    },
    hero: {
      enabled: readBoolean(hero.enabled, defaultAboutPageSettings.hero.enabled),
      eyebrow: readString(hero.eyebrow),
      title: readString(hero.title),
      description: readString(hero.description),
      imageUrl: readString(hero.imageUrl),
      imageAlt: readString(hero.imageAlt)
    },
    intro: {
      enabled: readBoolean(intro.enabled, defaultAboutPageSettings.intro.enabled),
      title: readString(intro.title),
      content: readString(intro.content),
      imageUrl: readString(intro.imageUrl),
      imageAlt: readString(intro.imageAlt),
      imagePosition: intro.imagePosition === "left" ? "left" : "right"
    },
    missionVision: {
      enabled: readBoolean(missionVision.enabled, defaultAboutPageSettings.missionVision.enabled),
      missionTitle: readString(missionVision.missionTitle),
      missionDescription: readString(missionVision.missionDescription),
      visionTitle: readString(missionVision.visionTitle),
      visionDescription: readString(missionVision.visionDescription),
      valuesTitle: readString(missionVision.valuesTitle),
      valuesDescription: readString(missionVision.valuesDescription)
    },
    advantages: {
      enabled: readBoolean(advantages.enabled, defaultAboutPageSettings.advantages.enabled),
      title: readString(advantages.title),
      description: readString(advantages.description),
      items: normalizeItems(advantages.items, (item) => ({
        title: readString(item.title),
        description: readString(item.description),
        icon: readString(item.icon)
      })).filter((item) => item.title || item.description || item.icon)
    },
    stats: {
      enabled: readBoolean(stats.enabled, defaultAboutPageSettings.stats.enabled),
      items: normalizeItems(stats.items, (item) => ({
        value: readString(item.value),
        label: readString(item.label)
      })).filter((item) => item.value || item.label)
    },
    gallery: {
      enabled: readBoolean(gallery.enabled, defaultAboutPageSettings.gallery.enabled),
      title: readString(gallery.title),
      description: readString(gallery.description),
      items: normalizeItems(gallery.items, (item) => ({
        imageUrl: readString(item.imageUrl),
        imageAlt: readString(item.imageAlt),
        title: readString(item.title)
      })).filter((item) => item.imageUrl)
    },
    cta: {
      enabled: readBoolean(cta.enabled, defaultAboutPageSettings.cta.enabled),
      title: readString(cta.title),
      description: readString(cta.description),
      buttonText: readString(cta.buttonText),
      buttonUrl: readString(cta.buttonUrl)
    }
  };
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

export async function getAboutPageSettings() {
  noStore();

  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: "about_page_settings" },
      select: { value: true }
    });
    return normalizeAboutPageSettings(setting?.value);
  } catch {
    return null;
  }
}
