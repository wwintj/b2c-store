"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { prisma } from "@/lib/prisma";
import { defaultSeoSettings, getSeoSettings, normalizeSiteUrl, splitPathList, type SeoSettings } from "@/lib/seo/seo-settings";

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
}

export async function saveSeoCoreSettings(formData: FormData) {
  await requireSuperAdmin("/admin/seo/settings");
  const current = await getSeoSettings();
  const siteUrl = normalizeSiteUrl(text(formData.get("siteUrl")));
  if (!siteUrl) return { ok: false, error: "invalid_site_url" as const };

  const settings: SeoSettings = {
    ...current,
    enabled: checkbox(formData, "enabled"),
    indexingEnabled: checkbox(formData, "indexingEnabled"),
    siteUrl,
    defaultTitle: text(formData.get("defaultTitle")) || defaultSeoSettings.defaultTitle,
    defaultDescription: text(formData.get("defaultDescription")) || defaultSeoSettings.defaultDescription,
    defaultOgImage: text(formData.get("defaultOgImage"))
  };
  await persistSeoSettings(settings);
  revalidateSeoSettings();
  await writeAuditLog({
    action: "update_seo_core_settings",
    entityType: "settings",
    entityId: "seo.settings",
    entityLabel: "基础 SEO 设置",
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
  const settings: SeoSettings = {
    ...current,
    robots: {
      enabled: checkbox(formData, "robotsEnabled"),
      includeSitemap: checkbox(formData, "includeSitemap"),
      disallowPaths: splitPathList(text(formData.get("disallowPaths"))),
      allowPaths: splitPathList(text(formData.get("allowPaths")))
    },
    noindex: {
      paths: splitPathList(text(formData.get("noindexPaths"))),
      extraPaths: splitPathList(text(formData.get("extraNoindexPaths")))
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

  const siteUrl = normalizeSiteUrl(text(formData.get("siteUrl")));
  if (!siteUrl) {
    return { ok: false, error: "invalid_site_url" as const };
  }

  const settings: SeoSettings = {
    enabled: checkbox(formData, "enabled"),
    siteUrl,
    defaultTitle: text(formData.get("defaultTitle")) || defaultSeoSettings.defaultTitle,
    defaultDescription: text(formData.get("defaultDescription")) || defaultSeoSettings.defaultDescription,
    defaultOgImage: text(formData.get("defaultOgImage")),
    indexingEnabled: checkbox(formData, "indexingEnabled"),
    sitemap: {
      enabled: checkbox(formData, "sitemapEnabled"),
      includeHome: checkbox(formData, "includeHome"),
      includeProducts: checkbox(formData, "includeProducts"),
      includeProductDetails: checkbox(formData, "includeProductDetails"),
      includeBlog: checkbox(formData, "includeBlog"),
      includeBlogPosts: checkbox(formData, "includeBlogPosts"),
      includeAbout: checkbox(formData, "includeAbout"),
      includeContact: checkbox(formData, "includeContact"),
      revalidateSeconds: positiveInteger(text(formData.get("revalidateSeconds")), defaultSeoSettings.sitemap.revalidateSeconds)
    },
    robots: {
      enabled: checkbox(formData, "robotsEnabled"),
      includeSitemap: checkbox(formData, "includeSitemap"),
      disallowPaths: splitPathList(text(formData.get("disallowPaths"))),
      allowPaths: splitPathList(text(formData.get("allowPaths")))
    },
    noindex: {
      paths: splitPathList(text(formData.get("noindexPaths"))),
      extraPaths: splitPathList(text(formData.get("extraNoindexPaths")))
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
    entityLabel: "SEO 設置",
    after: settings
  });

  return { ok: true as const };
}
