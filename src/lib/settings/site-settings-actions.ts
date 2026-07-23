"use server";

import type { Prisma } from "@prisma/client";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { getMediaLibrary } from "@/lib/admin/media-library";
import {
  defaultHeaderBrandingSettings,
  defaultHeaderNavigationItems,
  defaultSiteSettings,
  defaultFooterSettings,
  ensureFaqFooterLink,
  ensureFaqHeaderNavigationItem,
  getSiteSettings,
  type FooterColumn,
  type FooterColumnType,
  type FooterConfigLink,
  type FooterLocalizedText,
  type HeaderBrandingSettings,
  type HeaderNavigationItem
} from "@/lib/settings/site-settings";
import { writeAuditLog } from "@/lib/admin/audit-log";
import {
  createDefaultSocialMediaLinks,
  socialMediaPlatforms,
  type SocialMediaLinksSettings
} from "@/lib/settings/social-media-settings";
import { normalizeSiteTimeZone, siteTimeZoneSettingKey } from "@/lib/site-time-zone";

function normalizeNavigationItems(raw: string | null) {
  if (!raw) {
    return defaultHeaderNavigationItems;
  }

  try {
    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
      return defaultHeaderNavigationItems;
    }

    const items = parsed
      .map((item) => {
        if (!item || typeof item !== "object" || Array.isArray(item)) {
          return null;
        }

        const record = item as Record<string, unknown>;
        const labelZh = String(record.labelZh ?? "").trim();
        const labelEn = String(record.labelEn ?? "").trim();
        const href = String(record.href ?? "").trim();

        if (!labelZh || !labelEn || !href.startsWith("/")) {
          return null;
        }

        return {
          labelZh,
          labelEn,
          href,
          enabled: Boolean(record.enabled),
          sortOrder: Number.isFinite(Number(record.sortOrder))
            ? Number(record.sortOrder)
            : 100
        };
      })
      .filter((item): item is HeaderNavigationItem => Boolean(item))
      .sort((left, right) => left.sortOrder - right.sortOrder);

    return ensureFaqHeaderNavigationItem(items.length > 0 ? items : defaultHeaderNavigationItems);
  } catch {
    return defaultHeaderNavigationItems;
  }
}

function normalizeHeaderBrandingImageUrl(value: FormDataEntryValue | null) {
  const url = String(value ?? "").trim().slice(0, 2000);
  return url.startsWith("/") || url.startsWith("https://") || url.startsWith("http://")
    ? url
    : "";
}

function normalizeHeaderBrandingLocalizedText(formData: FormData, prefix: string) {
  return (["zh", "en", "es", "fr", "ru", "ar"] as const).reduce<FooterLocalizedText>((result, locale) => {
    const text = String(formData.get(`${prefix}_${locale}`) ?? "").trim().slice(0, 200);
    if (text) result[locale] = text;
    return result;
  }, {});
}

function normalizeHeaderBrandingSettings(formData: FormData): HeaderBrandingSettings {
  return {
    ...defaultHeaderBrandingSettings,
    desktopLogoUrl: normalizeHeaderBrandingImageUrl(formData.get("desktopLogoUrl")),
    mobileLogoUrl: normalizeHeaderBrandingImageUrl(formData.get("mobileLogoUrl")),
    faviconUrl: normalizeHeaderBrandingImageUrl(formData.get("faviconUrl")),
    logoAlt: normalizeHeaderBrandingLocalizedText(formData, "logoAlt"),
    mobileShortSiteName: normalizeHeaderBrandingLocalizedText(formData, "mobileShortSiteName"),
    showMobileLanguageShortcut: formData.get("showMobileLanguageShortcut") === "on"
  };
}

function normalizeProductsPerPage(value: FormDataEntryValue | null) {
  const parsed = Number(String(value ?? "").trim());
  if (!Number.isInteger(parsed)) {
    return defaultSiteSettings.productsPerPage;
  }

  return Math.min(60, Math.max(3, parsed));
}

function isSafePublicHref(value: string) {
  return (
    value.startsWith("/") ||
    value.startsWith("http://") ||
    value.startsWith("https://") ||
    value.startsWith("mailto:") ||
    value.startsWith("tel:")
  );
}

function parseSocialMediaLinks(formData: FormData) {
  const links = createDefaultSocialMediaLinks();
  for (const platform of socialMediaPlatforms) {
    const url = String(formData.get(platform.fieldName) ?? "").trim();
    const enabled = String(formData.get(`${platform.fieldName}Enabled`) ?? "") === "true";
    if (!url) {
      links[platform.key] = { enabled, url: "" };
      continue;
    }
    try {
      const parsedUrl = new URL(url);
      if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
        return { ok: false as const, message: `${platform.label} URL 必须以 http:// 或 https:// 开头。` };
      }
    } catch {
      return { ok: false as const, message: `${platform.label} URL 格式不正确，请检查后重试。` };
    }
    links[platform.key] = { enabled, url };
  }
  return { ok: true as const, links };
}

function normalizeFooterLocalizedText(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  const record = value as Record<string, unknown>;
  const locales = ["zh", "en", "es", "fr", "ru", "ar"] as const;

  return locales.reduce<FooterLocalizedText>((result, locale) => {
    const text = String(record[locale] ?? "").trim();
    if (text) {
      result[locale] = text;
    }
    return result;
  }, {});
}

function normalizeFooterColumnType(value: unknown): FooterColumnType {
  const type = String(value ?? "").trim();
  if (
    type === "companyInfo" ||
    type === "customLinks" ||
    type === "productCategories" ||
    type === "legalPages"
  ) {
    return type;
  }

  return "customLinks";
}

function normalizeFooterConfigLinks(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item, index) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        return null;
      }

      const record = item as Record<string, unknown>;
      const href = String(record.href ?? "").trim();
      const label = normalizeFooterLocalizedText(record.label);

      if (!href || !isSafePublicHref(href)) {
        return null;
      }

      return {
        id: String(record.id ?? "").trim() || `footer-link-${index + 1}`,
        enabled: record.enabled !== false,
        sortOrder: Number.isFinite(Number(record.sortOrder)) ? Number(record.sortOrder) : (index + 1) * 10,
        label,
        href,
        openInNewTab: Boolean(record.openInNewTab)
      };
    })
    .filter((item): item is FooterConfigLink => Boolean(item))
    .sort((left, right) => left.sortOrder - right.sortOrder);
}

function normalizeFooterConfig(raw: string | null) {
  if (!raw) {
    return defaultFooterSettings.footerConfig;
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return defaultFooterSettings.footerConfig;
    }

    const columnsValue = (parsed as Record<string, unknown>).columns;
    if (!Array.isArray(columnsValue)) {
      return defaultFooterSettings.footerConfig;
    }

    const columns = columnsValue
      .map((item, index): FooterColumn | null => {
        if (!item || typeof item !== "object" || Array.isArray(item)) {
          return null;
        }

        const record = item as Record<string, unknown>;
        const options =
          record.options && typeof record.options === "object" && !Array.isArray(record.options)
            ? (record.options as Record<string, unknown>)
            : {};

        return {
          id: String(record.id ?? "").trim() || `footer-column-${index + 1}`,
          type: normalizeFooterColumnType(record.type),
          enabled: record.enabled !== false,
          sortOrder: Number.isFinite(Number(record.sortOrder)) ? Number(record.sortOrder) : (index + 1) * 10,
          title: normalizeFooterLocalizedText(record.title),
          links: normalizeFooterConfigLinks(record.links),
          options: {
            ...(Number.isFinite(Number(options.maxItems)) ? { maxItems: Number(options.maxItems) } : {}),
            showDescription: options.showDescription !== false,
            showContact: options.showContact !== false,
            showSocial: options.showSocial !== false
          }
        };
      })
      .filter((item): item is FooterColumn => Boolean(item))
      .sort((left, right) => left.sortOrder - right.sortOrder);

    return ensureFaqFooterLink({
      columns: columns.length ? columns : defaultFooterSettings.footerConfig.columns
    });
  } catch {
    return defaultFooterSettings.footerConfig;
  }
}

function mergeFooterBasics(
  formData: FormData,
  current: Awaited<ReturnType<typeof getSiteSettings>>["footerSettings"],
  socialLinks: SocialMediaLinksSettings
) {
  return {
    ...current,
    description: String(formData.get("footerDescription") ?? "").trim(),
    copyright:
      String(formData.get("footerCopyright") ?? "").trim() ||
      defaultFooterSettings.copyright,
    socialLinks
  };
}

function upsertSystemSetting(key: string, value: Prisma.InputJsonValue, description: string) {
  return prisma.systemSetting.upsert({
    where: {
      key
    },
    update: {
      value,
      description
    },
    create: {
      key,
      value,
      description
    }
  });
}

export async function updateSiteBasicsSettings(formData: FormData) {
  await requireSuperAdmin("/admin/settings/site");

  const socialMediaResult = parseSocialMediaLinks(formData);
  if (!socialMediaResult.ok) return socialMediaResult;

  const current = await getSiteSettings();
  const frontendSiteName =
    String(formData.get("frontendSiteName") ?? "").trim() ||
    defaultSiteSettings.frontendSiteName;
  const adminSiteName =
    String(formData.get("adminSiteName") ?? "").trim() ||
    defaultSiteSettings.adminSiteName;
  const siteTimeZone = normalizeSiteTimeZone(formData.get("siteTimeZone"));
  const productsPerPage = normalizeProductsPerPage(formData.get("productsPerPage"));
  const footerSettings = mergeFooterBasics(formData, current.footerSettings, socialMediaResult.links);

  await prisma.$transaction([
    upsertSystemSetting("frontend_site_name", frontendSiteName, "Frontend website title."),
    upsertSystemSetting("admin_site_name", adminSiteName, "Admin system title."),
    upsertSystemSetting(
      siteTimeZoneSettingKey,
      siteTimeZone,
      "IANA time zone used for dashboard calendar boundaries and display."
    ),
    upsertSystemSetting(
      "products_per_page",
      productsPerPage,
      "Number of products shown per page on the storefront product list."
    ),
    upsertSystemSetting("footer_settings", footerSettings, "Storefront footer settings.")
  ]);

  await writeAuditLog({
    action: "update_site_basics_settings",
    entityType: "settings",
    entityId: "site_basics_settings",
    entityLabel: "基础设置",
    after: {
      frontendSiteName,
      adminSiteName,
      siteTimeZone,
      productsPerPage,
      socialPlatforms: socialMediaPlatforms
        .filter((platform) => footerSettings.socialLinks[platform.key].enabled)
        .map((platform) => platform.label)
    }
  });

  return {
    ok: true,
    message: "基础设置、站点时区和社群媒体链接已保存。"
  };
}

export async function updateHeaderNavigationSettings(formData: FormData) {
  await requireSuperAdmin("/admin/settings/header");

  const headerNavigationItems = normalizeNavigationItems(
    typeof formData.get("headerNavigationItems") === "string"
      ? String(formData.get("headerNavigationItems"))
      : null
  );
  const headerBranding = normalizeHeaderBrandingSettings(formData);

  await Promise.all([
    upsertSystemSetting(
      "header_navigation_items",
      headerNavigationItems,
      "Frontend header navigation items."
    ),
    upsertSystemSetting(
      "header_branding",
      headerBranding,
      "Frontend header branding and favicon settings."
    )
  ]);

  await writeAuditLog({
    action: "update_header_navigation_settings",
    entityType: "settings",
    entityId: "header_navigation_settings",
    entityLabel: "Header 导航",
    after: {
      navigationItemCount: headerNavigationItems.length,
      showMobileLanguageShortcut: headerBranding.showMobileLanguageShortcut
    }
  });

  return {
    ok: true
  };
}

export async function searchHeaderBrandingImages(queryInput = "") {
  await requireSuperAdmin("/admin/settings/header");
  const query = queryInput.trim().slice(0, 100);
  const images = await getMediaLibrary({ kind: "image", query, sort: "latest" });
  return images.slice(0, 60).map((image) => ({
    id: image.id,
    url: image.publicUrl,
    alt: image.alt,
    title: image.title,
    displayName: image.displayName,
    fileName: image.fileName
  }));
}

export async function updateFooterSettings(formData: FormData) {
  await requireSuperAdmin("/admin/settings/footer");

  const current = await getSiteSettings();
  const footerConfig = normalizeFooterConfig(
    typeof formData.get("footerConfig") === "string"
      ? String(formData.get("footerConfig"))
      : null
  );
  const footerSettings = {
    ...current.footerSettings,
    footerConfig
  };

  await upsertSystemSetting("footer_settings", footerSettings, "Storefront footer settings.");

  await writeAuditLog({
    action: "update_footer_settings",
    entityType: "settings",
    entityId: "footer_settings",
    entityLabel: "Footer 页脚",
    after: {
      footerColumnCount: footerSettings.footerConfig.columns.length,
      footerLinkCount: footerSettings.footerConfig.columns.reduce(
        (total, column) => total + column.links.length,
        0
      )
    }
  });

  return {
    ok: true
  };
}
