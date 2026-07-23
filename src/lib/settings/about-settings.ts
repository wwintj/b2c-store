import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import { routing, type Locale } from "@/i18n/routing";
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

export type AboutPageSeoSettings = {
  slug: string;
  title: string;
  description: string;
  focusKeyword: string;
  ogTitle: string;
  ogDescription: string;
  ogImageUrl: string;
  ogImageAlt: string;
  twitterTitle: string;
  twitterDescription: string;
  twitterImageUrl: string;
};

export type AboutPageLocaleSettings = {
  seo: {
  } & AboutPageSeoSettings;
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

export type AboutPageSettings = {
  version: 2;
  defaultLocale: Locale;
  locales: Record<Locale, AboutPageLocaleSettings>;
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

export const defaultAboutPageLocaleSettings: AboutPageLocaleSettings = {
  seo: {
    slug: "about-us",
    title: "About Us",
    description: "Learn more about our company, products, service, and values.",
    focusKeyword: "",
    ogTitle: "",
    ogDescription: "",
    ogImageUrl: "",
    ogImageAlt: "",
    twitterTitle: "",
    twitterDescription: "",
    twitterImageUrl: ""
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

function emptyLocaleSettings(): AboutPageLocaleSettings {
  return {
    seo: {
      slug: "about-us",
      title: "",
      description: "",
      focusKeyword: "",
      ogTitle: "",
      ogDescription: "",
      ogImageUrl: "",
      ogImageAlt: "",
      twitterTitle: "",
      twitterDescription: "",
      twitterImageUrl: ""
    },
    hero: { enabled: false, eyebrow: "", title: "", description: "", imageUrl: "", imageAlt: "" },
    intro: { enabled: false, title: "", content: "", imageUrl: "", imageAlt: "", imagePosition: "right" },
    missionVision: { enabled: false, missionTitle: "", missionDescription: "", visionTitle: "", visionDescription: "", valuesTitle: "", valuesDescription: "" },
    advantages: { enabled: false, title: "", description: "", items: [] },
    stats: { enabled: false, items: [] },
    gallery: { enabled: false, title: "", description: "", items: [] },
    cta: { enabled: false, title: "", description: "", buttonText: "", buttonUrl: "" }
  };
}

export const defaultAboutPageSettings: AboutPageSettings = {
  version: 2,
  defaultLocale: "en",
  locales: Object.fromEntries(
    routing.locales.map((locale) => [
      locale,
      locale === "en" ? defaultAboutPageLocaleSettings : emptyLocaleSettings()
    ])
  ) as Record<Locale, AboutPageLocaleSettings>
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

function normalizeLocaleSettings(value: unknown, fallbackEnabled = false): AboutPageLocaleSettings {
  const record = readObject(value);
  const seo = readObject(record.seo);
  const hero = readObject(record.hero);
  const intro = readObject(record.intro);
  const missionVision = readObject(record.missionVision);
  const advantages = readObject(record.advantages);
  const stats = readObject(record.stats);
  const gallery = readObject(record.gallery);
  const cta = readObject(record.cta);
  const defaults = fallbackEnabled ? defaultAboutPageLocaleSettings : emptyLocaleSettings();

  return {
    seo: {
      slug: readString(seo.slug) || "about-us",
      title: readString(seo.title),
      description: readString(seo.description),
      focusKeyword: readString(seo.focusKeyword),
      ogTitle: readString(seo.ogTitle),
      ogDescription: readString(seo.ogDescription),
      ogImageUrl: readString(seo.ogImageUrl),
      ogImageAlt: readString(seo.ogImageAlt),
      twitterTitle: readString(seo.twitterTitle),
      twitterDescription: readString(seo.twitterDescription),
      twitterImageUrl: readString(seo.twitterImageUrl)
    },
    hero: {
      enabled: readBoolean(hero.enabled, defaults.hero.enabled),
      eyebrow: readString(hero.eyebrow),
      title: readString(hero.title),
      description: readString(hero.description),
      imageUrl: readString(hero.imageUrl),
      imageAlt: readString(hero.imageAlt)
    },
    intro: {
      enabled: readBoolean(intro.enabled, defaults.intro.enabled),
      title: readString(intro.title),
      content: readString(intro.content),
      imageUrl: readString(intro.imageUrl),
      imageAlt: readString(intro.imageAlt),
      imagePosition: intro.imagePosition === "left" ? "left" : "right"
    },
    missionVision: {
      enabled: readBoolean(missionVision.enabled, defaults.missionVision.enabled),
      missionTitle: readString(missionVision.missionTitle),
      missionDescription: readString(missionVision.missionDescription),
      visionTitle: readString(missionVision.visionTitle),
      visionDescription: readString(missionVision.visionDescription),
      valuesTitle: readString(missionVision.valuesTitle),
      valuesDescription: readString(missionVision.valuesDescription)
    },
    advantages: {
      enabled: readBoolean(advantages.enabled, defaults.advantages.enabled),
      title: readString(advantages.title),
      description: readString(advantages.description),
      items: normalizeItems(advantages.items, (item) => ({
        title: readString(item.title), description: readString(item.description), icon: readString(item.icon)
      })).filter((item) => item.title || item.description || item.icon)
    },
    stats: {
      enabled: readBoolean(stats.enabled, defaults.stats.enabled),
      items: normalizeItems(stats.items, (item) => ({ value: readString(item.value), label: readString(item.label) }))
        .filter((item) => item.value || item.label)
    },
    gallery: {
      enabled: readBoolean(gallery.enabled, defaults.gallery.enabled),
      title: readString(gallery.title),
      description: readString(gallery.description),
      items: normalizeItems(gallery.items, (item) => ({
        imageUrl: readString(item.imageUrl), imageAlt: readString(item.imageAlt), title: readString(item.title)
      })).filter((item) => item.imageUrl)
    },
    cta: {
      enabled: readBoolean(cta.enabled, defaults.cta.enabled),
      title: readString(cta.title),
      description: readString(cta.description),
      buttonText: readString(cta.buttonText),
      buttonUrl: readString(cta.buttonUrl)
    }
  };
}

function normalizeAboutPageSettings(value: Prisma.JsonValue | undefined): AboutPageSettings | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const knownSections = ["seo", "hero", "intro", "missionVision", "advantages", "stats", "gallery", "cta"];
  const localesRecord = readObject(record.locales);

  if (record.version === 2 && Object.keys(localesRecord).length) {
    const defaultLocale = routing.locales.includes(record.defaultLocale as Locale)
      ? record.defaultLocale as Locale
      : routing.defaultLocale;
    return {
      version: 2,
      defaultLocale,
      locales: Object.fromEntries(routing.locales.map((locale) => [
        locale,
        normalizeLocaleSettings(localesRecord[locale])
      ])) as Record<Locale, AboutPageLocaleSettings>
    };
  }

  if (!knownSections.some((key) => Object.keys(readObject(record[key])).length > 0)) return null;
  const legacy = normalizeLocaleSettings(record, true);
  return {
    version: 2,
    defaultLocale: "en",
    locales: Object.fromEntries(routing.locales.map((locale) => [
      locale,
      locale === "en" ? legacy : emptyLocaleSettings()
    ])) as Record<Locale, AboutPageLocaleSettings>
  };
}

export function hasAboutLocaleContent(settings: AboutPageLocaleSettings) {
  return Boolean(
    settings.hero.eyebrow || settings.hero.title || settings.hero.description || settings.hero.imageUrl ||
    settings.intro.title || settings.intro.content || settings.intro.imageUrl ||
    settings.missionVision.missionTitle || settings.missionVision.missionDescription ||
    settings.missionVision.visionTitle || settings.missionVision.visionDescription ||
    settings.missionVision.valuesTitle || settings.missionVision.valuesDescription ||
    settings.advantages.title || settings.advantages.description || settings.advantages.items.length ||
    settings.stats.items.length || settings.gallery.title || settings.gallery.description || settings.gallery.items.length ||
    settings.cta.title || settings.cta.description || settings.cta.buttonText || settings.cta.buttonUrl
  );
}

export function getLocalizedAboutPageSettings(settings: AboutPageSettings, locale: Locale) {
  const localized = settings.locales[locale];
  const fallback = settings.locales[settings.defaultLocale];
  const content = hasAboutLocaleContent(localized)
    ? localized
    : hasAboutLocaleContent(fallback)
      ? fallback
      : null;
  if (!content) return null;

  const localizedSeo = localized.seo.title || localized.seo.description || localized.seo.focusKeyword ||
    localized.seo.ogTitle || localized.seo.ogDescription || localized.seo.ogImageUrl ||
    localized.seo.twitterTitle || localized.seo.twitterDescription || localized.seo.twitterImageUrl;
  return {
    ...content,
    seo: localizedSeo ? localized.seo : fallback.seo
  };
}

export function getAboutSlug(settings: AboutPageSettings | null, locale: Locale) {
  const localized = settings?.locales[locale];
  const fallback = settings?.locales[settings.defaultLocale];
  return localized?.seo.slug || fallback?.seo.slug || "about-us";
}

export function getAboutLocalizedPaths(settings: AboutPageSettings | null) {
  return Object.fromEntries(routing.locales.map((locale) => [
    locale,
    `/${getAboutSlug(settings, locale)}`
  ])) as Record<Locale, string>;
}

export function getAboutIndexableLocalizedPaths(settings: AboutPageSettings | null) {
  if (!settings) {
    return getAboutLocalizedPaths(settings);
  }

  return Object.fromEntries(
    routing.locales.flatMap((locale) => {
      const localized = settings.locales[locale];
      return localized && hasAboutLocaleContent(localized)
        ? [[locale, `/${getAboutSlug(settings, locale)}`]]
        : [];
    })
  ) as Partial<Record<Locale, string>>;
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
  if (provider === "amap") return "高德地图";
  if (provider === "baidu") return "百度地图";
  if (provider === "custom") return "自定义地图";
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
