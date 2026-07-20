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
  normalizeSocialMediaLinks,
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

    return items.length > 0 ? items : defaultHeaderNavigationItems;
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

function normalizeHomeSeoSettings(formData: FormData) {
  const permalink = String(formData.get("homeSeoPermalink") ?? "").trim();

  return {
    focusKeyword: String(formData.get("homeSeoFocusKeyword") ?? "").trim(),
    title: String(formData.get("homeSeoTitle") ?? "").trim(),
    permalink: permalink.startsWith("/") ? permalink : "/",
    description: String(formData.get("homeSeoDescription") ?? "").trim()
  };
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

function parseFooterLinks(value: FormDataEntryValue | null) {
  return String(value ?? "")
    .split(/\r?\n/)
    .map((line) => {
      const [rawLabel, ...hrefParts] = line.split("|");
      const label = String(rawLabel ?? "").trim();
      const href = hrefParts.join("|").trim();

      if (!label || !href || !isSafePublicHref(href)) {
        return null;
      }

      return { label, href };
    })
    .filter((item): item is { label: string; href: string } => Boolean(item));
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

    return {
      columns: columns.length ? columns : defaultFooterSettings.footerConfig.columns
    };
  } catch {
    return defaultFooterSettings.footerConfig;
  }
}

function normalizeFooterSettings(formData: FormData) {
  const column1Links = parseFooterLinks(formData.get("footerColumn1Links"));
  const column2Links = parseFooterLinks(formData.get("footerColumn2Links"));
  const socialLinks = parseFooterLinks(formData.get("footerSocialLinks"));
  const footerConfig = normalizeFooterConfig(
    typeof formData.get("footerConfig") === "string"
      ? String(formData.get("footerConfig"))
      : null
  );

  return {
    companyName:
      String(formData.get("footerCompanyName") ?? "").trim() ||
      defaultFooterSettings.companyName,
    description: String(formData.get("footerDescription") ?? "").trim(),
    contactEmail: String(formData.get("footerContactEmail") ?? "").trim(),
    phone: String(formData.get("footerPhone") ?? "").trim(),
    address: String(formData.get("footerAddress") ?? "").trim(),
    copyright:
      String(formData.get("footerCopyright") ?? "").trim() ||
      defaultFooterSettings.copyright,
    column1Title:
      String(formData.get("footerColumn1Title") ?? "").trim() ||
      defaultFooterSettings.column1Title,
    column1Links: column1Links.length ? column1Links : defaultFooterSettings.column1Links,
    column2Title:
      String(formData.get("footerColumn2Title") ?? "").trim() ||
      defaultFooterSettings.column2Title,
    column2Links: column2Links.length ? column2Links : defaultFooterSettings.column2Links,
    socialLinks: normalizeSocialMediaLinks(socialLinks),
    footerConfig
  };
}

function mergeFooterBasics(
  formData: FormData,
  current: Awaited<ReturnType<typeof getSiteSettings>>["footerSettings"],
  socialLinks: SocialMediaLinksSettings
) {
  return {
    ...current,
    companyName:
      String(formData.get("footerCompanyName") ?? "").trim() ||
      defaultFooterSettings.companyName,
    description: String(formData.get("footerDescription") ?? "").trim(),
    contactEmail: String(formData.get("footerContactEmail") ?? "").trim(),
    phone: String(formData.get("footerPhone") ?? "").trim(),
    address: String(formData.get("footerAddress") ?? "").trim(),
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
      footerCompanyName: footerSettings.companyName,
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

export async function updateHomeSettings(formData: FormData) {
  await requireSuperAdmin("/admin/settings/home");

  const homeSeoSettings = normalizeHomeSeoSettings(formData);

  await upsertSystemSetting("home_seo_settings", homeSeoSettings, "Homepage SEO settings.");

  await writeAuditLog({
    action: "update_home_settings",
    entityType: "settings",
    entityId: "home_settings",
    entityLabel: "首页设置",
    after: {
      homeSeoSettings
    }
  });

  return {
    ok: true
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

export async function updateSiteSettings(formData: FormData) {
  await requireSuperAdmin("/admin/settings");

  const frontendSiteName =
    String(formData.get("frontendSiteName") ?? "").trim() ||
    defaultSiteSettings.frontendSiteName;
  const adminSiteName =
    String(formData.get("adminSiteName") ?? "").trim() ||
    defaultSiteSettings.adminSiteName;
  const headerNavigationItems = normalizeNavigationItems(
    typeof formData.get("headerNavigationItems") === "string"
      ? String(formData.get("headerNavigationItems"))
      : null
  );
  const productsPerPage = normalizeProductsPerPage(formData.get("productsPerPage"));
  const homeSeoSettings = normalizeHomeSeoSettings(formData);
  const footerSettings = normalizeFooterSettings(formData);

  await prisma.$transaction([
    prisma.systemSetting.upsert({
      where: {
        key: "frontend_site_name"
      },
      update: {
        value: frontendSiteName,
        description: "Frontend website title."
      },
      create: {
        key: "frontend_site_name",
        value: frontendSiteName,
        description: "Frontend website title."
      }
    }),
    prisma.systemSetting.upsert({
      where: {
        key: "admin_site_name"
      },
      update: {
        value: adminSiteName,
        description: "Admin system title."
      },
      create: {
        key: "admin_site_name",
        value: adminSiteName,
        description: "Admin system title."
      }
    }),
    prisma.systemSetting.upsert({
      where: {
        key: "header_navigation_items"
      },
      update: {
        value: headerNavigationItems,
        description: "Frontend header navigation items."
      },
      create: {
        key: "header_navigation_items",
        value: headerNavigationItems,
        description: "Frontend header navigation items."
      }
    }),
    prisma.systemSetting.upsert({
      where: {
        key: "products_per_page"
      },
      update: {
        value: productsPerPage,
        description: "Number of products shown per page on the storefront product list."
      },
      create: {
        key: "products_per_page",
        value: productsPerPage,
        description: "Number of products shown per page on the storefront product list."
      }
    }),
    prisma.systemSetting.upsert({
      where: {
        key: "home_seo_settings"
      },
      update: {
        value: homeSeoSettings,
        description: "Homepage SEO settings."
      },
      create: {
        key: "home_seo_settings",
        value: homeSeoSettings,
        description: "Homepage SEO settings."
      }
    }),
    prisma.systemSetting.upsert({
      where: {
        key: "footer_settings"
      },
      update: {
        value: footerSettings,
        description: "Storefront footer settings."
      },
      create: {
        key: "footer_settings",
        value: footerSettings,
        description: "Storefront footer settings."
      }
    })
  ]);

  await writeAuditLog({
    action: "update_site_settings",
    entityType: "settings",
    entityId: "site_settings",
    entityLabel: "站點設定",
    after: {
      frontendSiteName,
      adminSiteName,
      navigationItemCount: headerNavigationItems.length,
      productsPerPage,
      homeSeoSettings,
      footerCompanyName: footerSettings.companyName,
      footerColumnCount: footerSettings.footerConfig.columns.length,
      footerLinkCount:
        footerSettings.column1Links.length +
        footerSettings.column2Links.length +
        Object.values(footerSettings.socialLinks).filter((link) => link.url).length +
        footerSettings.footerConfig.columns.reduce(
          (total, column) => total + column.links.length,
          0
        )
    }
  });

  return {
    ok: true
  };
}
