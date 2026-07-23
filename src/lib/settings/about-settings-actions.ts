"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { routing, type Locale } from "@/i18n/routing";
import { localePathFor } from "@/i18n/locale-detection";
import { prisma } from "@/lib/prisma";
import {
  defaultAboutMapSettings,
  getAboutMapSettings,
  getAboutLocalizedPaths,
  type AboutPageLocaleSettings,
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

const reservedAboutSlugs = new Set([
  "admin", "api", "products", "product", "blog", "cart", "checkout", "login", "register",
  "account", "search", "faq", "contact-us", "privacy-policy", "terms-of-service", "shipping-policy",
  "refund-policy", "payment-policy", "uploads", "robots.txt", "sitemap.xml", "rss.xml", "feed.xml",
  "unsubscribe", "order-lookup", "about", "contact"
]);

function localeField(locale: Locale, name: string) {
  return `${locale}_${name}`;
}

function readLocaleSettings(formData: FormData, locale: Locale): AboutPageLocaleSettings {
  const field = (name: string, maxLength: number) => readLimited(formData, localeField(locale, name), maxLength);
  const enabled = (name: string) => readEnabled(formData, localeField(locale, name));
  return {
    seo: {
      slug: field("seoSlug", 120) || "about-us",
      title: field("seoTitle", 180),
      description: field("seoDescription", 500),
      focusKeyword: field("seoFocusKeyword", 180),
      ogTitle: field("seoOgTitle", 180),
      ogDescription: field("seoOgDescription", 500),
      ogImageUrl: field("seoOgImageUrl", 1000),
      ogImageAlt: field("seoOgImageAlt", 240),
      twitterTitle: field("seoTwitterTitle", 180),
      twitterDescription: field("seoTwitterDescription", 500),
      twitterImageUrl: field("seoTwitterImageUrl", 1000)
    },
    hero: {
      enabled: enabled("heroEnabled"), eyebrow: field("heroEyebrow", 120), title: field("heroTitle", 240),
      description: field("heroDescription", 1000), imageUrl: field("heroImageUrl", 1000), imageAlt: field("heroImageAlt", 240)
    },
    intro: {
      enabled: enabled("introEnabled"), title: field("introTitle", 240), content: field("introContent", 10000),
      imageUrl: field("introImageUrl", 1000), imageAlt: field("introImageAlt", 240),
      imagePosition: readString(formData.get(localeField(locale, "introImagePosition"))) === "left" ? "left" : "right"
    },
    missionVision: {
      enabled: enabled("missionVisionEnabled"), missionTitle: field("missionTitle", 180),
      missionDescription: field("missionDescription", 1000), visionTitle: field("visionTitle", 180),
      visionDescription: field("visionDescription", 1000), valuesTitle: field("valuesTitle", 180),
      valuesDescription: field("valuesDescription", 1000)
    },
    advantages: {
      enabled: enabled("advantagesEnabled"), title: field("advantagesTitle", 240), description: field("advantagesDescription", 1000),
      items: Array.from({ length: 6 }, (_, index) => ({
        title: field(`advantageTitle_${index}`, 180), description: field(`advantageDescription_${index}`, 1000), icon: field(`advantageIcon_${index}`, 40)
      })).filter((item) => item.title || item.description || item.icon)
    },
    stats: {
      enabled: enabled("statsEnabled"),
      items: Array.from({ length: 6 }, (_, index) => ({ value: field(`statValue_${index}`, 80), label: field(`statLabel_${index}`, 180) }))
        .filter((item) => item.value || item.label)
    },
    gallery: {
      enabled: enabled("galleryEnabled"), title: field("galleryTitle", 240), description: field("galleryDescription", 1000),
      items: Array.from({ length: 6 }, (_, index) => ({
        imageUrl: field(`galleryImageUrl_${index}`, 1000), imageAlt: field(`galleryImageAlt_${index}`, 240), title: field(`galleryTitle_${index}`, 180)
      })).filter((item) => item.imageUrl)
    },
    cta: {
      enabled: enabled("ctaEnabled"), title: field("ctaTitle", 240), description: field("ctaDescription", 1000),
      buttonText: field("ctaButtonText", 120), buttonUrl: field("ctaButtonUrl", 1000)
    }
  };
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

  const current = await getAboutMapSettings();

  const enabled = readString(formData.get("enabled")) === "true";
  const provider = normalizeProvider(readString(formData.get("provider")));
  const title = readString(formData.get("title")) || defaultAboutMapSettings.title;
  const description = readString(formData.get("description"));
  const address = current.address;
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
    entityLabel: "关于我们地图设置",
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
  const defaultLocaleValue = readString(formData.get("defaultLocale"));
  const defaultLocale = routing.locales.includes(defaultLocaleValue as Locale) ? defaultLocaleValue as Locale : routing.defaultLocale;
  const settings: AboutPageSettings = {
    version: 2,
    defaultLocale,
    locales: Object.fromEntries(routing.locales.map((locale) => [locale, readLocaleSettings(formData, locale)])) as Record<Locale, AboutPageLocaleSettings>
  };

  for (const locale of routing.locales) {
    const slug = settings.locales[locale].seo.slug;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      return { ok: false, message: `${locale.toUpperCase()} slug 无效：只能使用小写字母、数字与中间短横线。` };
    }
    if (slug !== "about-us" && (reservedAboutSlugs.has(slug) || routing.locales.includes(slug as Locale))) {
      return { ok: false, message: `${locale.toUpperCase()} slug「${slug}」是系统保留路径，请更换。` };
    }
  }

  const urls = routing.locales.flatMap((locale) => {
    const value = settings.locales[locale];
    return [value.hero.imageUrl, value.intro.imageUrl, value.cta.buttonUrl, value.seo.ogImageUrl, value.seo.twitterImageUrl, ...value.gallery.items.map((item) => item.imageUrl)];
  });
  if (urls.some((value) => !isSafeUrl(value))) {
    return { ok: false, message: "图片或按钮 URL 无效，请使用 http(s) 或站内 / 路径。" };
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
    entityLabel: "关于我们页面内容",
    after: settings
  });

  revalidatePath("/admin/about");
  revalidatePath("/about-us");
  revalidatePath("/[locale]/about-us", "page");
  const localizedPaths = getAboutLocalizedPaths(settings);
  routing.locales.forEach((locale) => revalidatePath(localePathFor(localizedPaths[locale], locale)));

  return { ok: true, message: "关于我们页面设置已保存。" };
}
