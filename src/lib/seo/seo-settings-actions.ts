"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { localePathFor } from "@/i18n/locale-detection";
import { routing, type Locale } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";
import { parseSeoRuleListInput } from "@/lib/seo/indexing-policy";
import {
  defaultSeoSettings,
  getSeoSettings,
  mergeFaqSeoSettings,
  mergeHomepageSeoSettings,
  normalizeSiteUrl,
  type FaqSeoLocaleSettings,
  type HomepageSeoLocaleSettings,
  type SeoSettings
} from "@/lib/seo/seo-settings";

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function checkbox(formData: FormData, key: string) {
  return text(formData.get(key)) === "true";
}

function positiveInteger(value: string, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

const homepageSeoFields = [
  "title",
  "focusKeyword",
  "metaDescription",
  "ogTitle",
  "ogDescription",
  "ogImageUrl"
] as const satisfies ReadonlyArray<keyof HomepageSeoLocaleSettings>;

const faqSeoFields = homepageSeoFields satisfies ReadonlyArray<keyof FaqSeoLocaleSettings>;

function isSafeImageUrl(value: string) {
  if (!value) return true;
  if (value.startsWith("/") && !value.startsWith("//")) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function readHomepageSeoLocales(formData: FormData) {
  return Object.fromEntries(
    routing.locales.map((locale) => [
      locale,
      Object.fromEntries(
        homepageSeoFields.map((field) => [field, text(formData.get(`${locale}_${field}`))])
      ) as unknown as HomepageSeoLocaleSettings
    ])
  ) as Record<Locale, HomepageSeoLocaleSettings>;
}

function readFaqSeoLocales(formData: FormData) {
  return Object.fromEntries(
    routing.locales.map((locale) => [
      locale,
      Object.fromEntries(
        faqSeoFields.map((field) => [field, text(formData.get(`${locale}_${field}`))])
      ) as unknown as FaqSeoLocaleSettings
    ])
  ) as Record<Locale, FaqSeoLocaleSettings>;
}

function configuredHomepageSeoLocales(locales: Record<Locale, HomepageSeoLocaleSettings>) {
  return routing.locales.filter((locale) => homepageSeoFields.some((field) => Boolean(locales[locale][field])));
}

async function persistSeoSettings(settings: SeoSettings) {
  await prisma.systemSetting.upsert({
    where: { key: "seo.settings" },
    update: {
      value: settings,
      description: "Controls storefront SEO metadata, sitemap, robots, and noindex defaults."
    },
    create: {
      key: "seo.settings",
      value: settings,
      description: "Controls storefront SEO metadata, sitemap, robots, and noindex defaults."
    }
  });
}

function revalidateSeoSettings() {
  revalidatePath("/admin/seo");
  revalidatePath("/admin/seo/settings");
  revalidatePath("/admin/seo/check");
  revalidatePath("/sitemap.xml");
  revalidatePath("/robots.txt");
  revalidatePath("/");
  revalidatePath("/products");
  revalidatePath("/blog");
  for (const locale of routing.locales) {
    revalidatePath(localePathFor("/", locale));
  }
}

export async function saveSeoCoreSettings(formData: FormData) {
  await requireSuperAdmin("/admin/seo/settings");
  const current = await getSeoSettings();
  const siteUrl = normalizeSiteUrl(text(formData.get("siteUrl")));
  if (!siteUrl) return { ok: false, error: "invalid_site_url" as const };
  const defaultOgImage = text(formData.get("defaultOgImage"));
  if (!isSafeImageUrl(defaultOgImage)) {
    return { ok: false, error: "invalid_og_image_url" as const };
  }

  const settings: SeoSettings = {
    ...current,
    enabled: checkbox(formData, "enabled"),
    indexingEnabled: checkbox(formData, "indexingEnabled"),
    siteUrl,
    defaultTitle: text(formData.get("defaultTitle")) || defaultSeoSettings.defaultTitle,
    defaultDescription: text(formData.get("defaultDescription")) || defaultSeoSettings.defaultDescription,
    defaultOgImage
  };
  await persistSeoSettings(settings);
  revalidateSeoSettings();
  await writeAuditLog({
    action: "update_seo_core_settings",
    entityType: "settings",
    entityId: "seo.settings",
    entityLabel: "站点 SEO 设置",
    after: {
      enabled: settings.enabled,
      indexingEnabled: settings.indexingEnabled,
      siteUrl: settings.siteUrl,
      defaultTitle: settings.defaultTitle,
      defaultDescriptionConfigured: Boolean(settings.defaultDescription),
      defaultOgImageConfigured: Boolean(settings.defaultOgImage)
    }
  });
  return { ok: true as const };
}

export async function saveHomepageSeoSettings(formData: FormData) {
  await requireSuperAdmin("/admin/seo/settings#homepage-seo");
  const current = await getSeoSettings();
  const locales = readHomepageSeoLocales(formData);
  const invalidOgLocale = routing.locales.find((locale) => !isSafeImageUrl(locales[locale].ogImageUrl));
  if (invalidOgLocale) {
    return { ok: false, error: "invalid_og_image_url" as const, locale: invalidOgLocale };
  }

  const changedLocales = routing.locales.filter((locale) => (
    homepageSeoFields.some((field) => current.home.locales[locale][field] !== locales[locale][field])
  ));
  const changedFields = Object.fromEntries(
    changedLocales.map((locale) => [
      locale,
      homepageSeoFields.filter((field) => current.home.locales[locale][field] !== locales[locale][field])
    ])
  );
  const settings = mergeHomepageSeoSettings(current, locales);

  await persistSeoSettings(settings);
  revalidateSeoSettings();
  await writeAuditLog({
    action: "update_homepage_seo_settings",
    entityType: "seo_settings",
    entityId: "seo.settings",
    entityLabel: "首页 SEO",
    before: {
      configuredLocales: configuredHomepageSeoLocales(current.home.locales),
      changedLocales
    },
    after: {
      configuredLocales: configuredHomepageSeoLocales(locales),
      changedLocales,
      changedFields
    }
  });

  return { ok: true as const };
}

export async function saveFaqSeoSettings(formData: FormData) {
  await requireSuperAdmin("/admin/seo/settings#faq-seo");
  const current = await getSeoSettings();
  const locales = readFaqSeoLocales(formData);
  const invalidOgLocale = routing.locales.find((locale) => !isSafeImageUrl(locales[locale].ogImageUrl));
  if (invalidOgLocale) {
    return { ok: false, error: "invalid_og_image_url" as const, locale: invalidOgLocale };
  }
  const changedLocales = routing.locales.filter((locale) => (
    faqSeoFields.some((field) => current.faq.locales[locale][field] !== locales[locale][field])
  ));
  const settings = mergeFaqSeoSettings(current, locales);
  await persistSeoSettings(settings);
  revalidateSeoSettings();
  await writeAuditLog({
    action: "update_faq_seo_settings",
    entityType: "seo_settings",
    entityId: "seo.settings",
    entityLabel: "FAQ 页面 SEO",
    before: { configuredLocales: routing.locales.filter((locale) => faqSeoFields.some((field) => current.faq.locales[locale][field])) },
    after: { configuredLocales: routing.locales.filter((locale) => faqSeoFields.some((field) => locales[locale][field])), changedLocales }
  });
  return { ok: true as const };
}

export async function saveSeoSitemapSettings(formData: FormData) {
  await requireSuperAdmin("/admin/seo/settings");
  const current = await getSeoSettings();
  const settings: SeoSettings = {
    ...current,
    sitemap: {
      enabled: checkbox(formData, "sitemapEnabled"),
      includeHome: checkbox(formData, "includeHome"),
      includeProducts: checkbox(formData, "includeProducts"),
      includeProductDetails: checkbox(formData, "includeProductDetails"),
      includeBlog: checkbox(formData, "includeBlog"),
      includeBlogPosts: checkbox(formData, "includeBlogPosts"),
      includeAbout: checkbox(formData, "includeAbout"),
      includeContact: checkbox(formData, "includeContact"),
      includeFaq: checkbox(formData, "includeFaq"),
      revalidateSeconds: positiveInteger(text(formData.get("revalidateSeconds")), current.sitemap.revalidateSeconds)
    }
  };
  await persistSeoSettings(settings);
  revalidateSeoSettings();
  await writeAuditLog({
    action: "update_seo_sitemap_settings",
    entityType: "settings",
    entityId: "seo.settings",
    entityLabel: "Sitemap 设置",
    after: settings.sitemap
  });
  return { ok: true as const };
}

export async function saveSeoCrawlSettings(formData: FormData) {
  await requireSuperAdmin("/admin/seo/settings");
  const current = await getSeoSettings();
  const disallowPaths = parseSeoRuleListInput(text(formData.get("disallowPaths")));
  const allowPaths = parseSeoRuleListInput(text(formData.get("allowPaths")));
  const noindexPaths = parseSeoRuleListInput(text(formData.get("noindexPaths")));
  const extraNoindexPaths = parseSeoRuleListInput(text(formData.get("extraNoindexPaths")));
  if ([disallowPaths, allowPaths, noindexPaths, extraNoindexPaths].some((result) => result.invalidPaths.length)) {
    return { ok: false, error: "invalid_crawl_path" as const };
  }
  const settings: SeoSettings = {
    ...current,
    robots: {
      enabled: checkbox(formData, "robotsEnabled"),
      includeSitemap: checkbox(formData, "includeSitemap"),
      disallowPaths: disallowPaths.paths,
      allowPaths: allowPaths.paths
    },
    noindex: {
      paths: noindexPaths.paths,
      extraPaths: extraNoindexPaths.paths
    }
  };
  await persistSeoSettings(settings);
  revalidateSeoSettings();
  await writeAuditLog({
    action: "update_seo_crawl_settings",
    entityType: "settings",
    entityId: "seo.settings",
    entityLabel: "高级抓取与索引设置",
    after: { robots: settings.robots, noindex: settings.noindex }
  });
  return { ok: true as const };
}

export async function saveSeoSettings(formData: FormData) {
  await requireSuperAdmin("/admin/seo");
  const current = await getSeoSettings();

  const siteUrl = normalizeSiteUrl(text(formData.get("siteUrl")));
  if (!siteUrl) {
    return { ok: false, error: "invalid_site_url" as const };
  }
  const defaultOgImage = text(formData.get("defaultOgImage"));
  if (!isSafeImageUrl(defaultOgImage)) {
    return { ok: false, error: "invalid_og_image_url" as const };
  }
  const disallowPaths = parseSeoRuleListInput(text(formData.get("disallowPaths")));
  const allowPaths = parseSeoRuleListInput(text(formData.get("allowPaths")));
  const noindexPaths = parseSeoRuleListInput(text(formData.get("noindexPaths")));
  const extraNoindexPaths = parseSeoRuleListInput(text(formData.get("extraNoindexPaths")));
  if ([disallowPaths, allowPaths, noindexPaths, extraNoindexPaths].some((result) => result.invalidPaths.length)) {
    return { ok: false, error: "invalid_crawl_path" as const };
  }

  const settings: SeoSettings = {
    enabled: checkbox(formData, "enabled"),
    siteUrl,
    defaultTitle: text(formData.get("defaultTitle")) || defaultSeoSettings.defaultTitle,
    defaultDescription: text(formData.get("defaultDescription")) || defaultSeoSettings.defaultDescription,
    defaultOgImage,
    indexingEnabled: checkbox(formData, "indexingEnabled"),
    home: current.home,
    faq: current.faq,
    sitemap: {
      enabled: checkbox(formData, "sitemapEnabled"),
      includeHome: checkbox(formData, "includeHome"),
      includeProducts: checkbox(formData, "includeProducts"),
      includeProductDetails: checkbox(formData, "includeProductDetails"),
      includeBlog: checkbox(formData, "includeBlog"),
      includeBlogPosts: checkbox(formData, "includeBlogPosts"),
      includeAbout: checkbox(formData, "includeAbout"),
      includeContact: checkbox(formData, "includeContact"),
      includeFaq: formData.has("includeFaq")
        ? checkbox(formData, "includeFaq")
        : current.sitemap.includeFaq,
      revalidateSeconds: positiveInteger(text(formData.get("revalidateSeconds")), defaultSeoSettings.sitemap.revalidateSeconds)
    },
    robots: {
      enabled: checkbox(formData, "robotsEnabled"),
      includeSitemap: checkbox(formData, "includeSitemap"),
      disallowPaths: disallowPaths.paths,
      allowPaths: allowPaths.paths
    },
    noindex: {
      paths: noindexPaths.paths,
      extraPaths: extraNoindexPaths.paths
    }
  };

  await persistSeoSettings(settings);

  revalidatePath("/admin/seo");
  revalidatePath("/sitemap.xml");
  revalidatePath("/robots.txt");
  revalidatePath("/");
  revalidatePath("/products");
  revalidatePath("/blog");

  await writeAuditLog({
    action: "update_seo_settings",
    entityType: "settings",
    entityId: "seo.settings",
    entityLabel: "SEO 设置",
    after: settings
  });

  return { ok: true as const };
}
