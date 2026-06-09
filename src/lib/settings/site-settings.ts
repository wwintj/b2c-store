import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type HeaderNavigationItem = {
  labelZh: string;
  labelEn: string;
  href: string;
  enabled: boolean;
  sortOrder: number;
};

export type HomeSeoSettings = {
  focusKeyword: string;
  title: string;
  permalink: string;
  description: string;
};

export type FooterLink = {
  label: string;
  href: string;
};

export type FooterSettings = {
  companyName: string;
  description: string;
  contactEmail: string;
  phone: string;
  address: string;
  copyright: string;
  column1Title: string;
  column1Links: FooterLink[];
  column2Title: string;
  column2Links: FooterLink[];
  socialLinks: FooterLink[];
};

export const defaultHeaderNavigationItems: HeaderNavigationItem[] = [
  {
    labelZh: "产品",
    labelEn: "Products",
    href: "/products",
    enabled: true,
    sortOrder: 20
  },
  {
    labelZh: "关于我们",
    labelEn: "About Us",
    href: "/about-us",
    enabled: true,
    sortOrder: 30
  },
  {
    labelZh: "新闻",
    labelEn: "Blog",
    href: "/blog",
    enabled: true,
    sortOrder: 40
  },
  {
    labelZh: "联系我们",
    labelEn: "Contact Us",
    href: "/contact-us",
    enabled: true,
    sortOrder: 50
  }
];

export const defaultFooterSettings: FooterSettings = {
  companyName: "B2C Store",
  description: "Products, digital goods, and services for global customers.",
  contactEmail: "",
  phone: "",
  address: "",
  copyright: `© ${new Date().getFullYear()} B2C Store. All rights reserved.`,
  column1Title: "Products",
  column1Links: [{ label: "Products", href: "/products" }],
  column2Title: "Company",
  column2Links: [
    { label: "About Us", href: "/about-us" },
    { label: "Blog", href: "/blog" },
    { label: "Contact Us", href: "/contact-us" }
  ],
  socialLinks: []
};

export const defaultSiteSettings = {
  frontendSiteName: "B2C Store",
  adminSiteName: "B2C后台",
  headerNavigationItems: defaultHeaderNavigationItems,
  productsPerPage: 9,
  homeSeoSettings: {
    focusKeyword: "",
    title: "",
    permalink: "/",
    description: ""
  } satisfies HomeSeoSettings,
  footerSettings: defaultFooterSettings
};

type SiteSettingKey =
  | "frontend_site_name"
  | "admin_site_name"
  | "header_navigation_items"
  | "products_per_page"
  | "home_seo_settings"
  | "footer_settings";

function readJsonString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function readJsonNumber(value: unknown) {
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : null;
}

function isSafePublicHref(value: string) {
  return value.startsWith("/") || value.startsWith("http://") || value.startsWith("https://");
}

function normalizeProductsPerPage(value: unknown) {
  const parsed = readJsonNumber(value);
  if (!parsed) {
    return defaultSiteSettings.productsPerPage;
  }

  return Math.min(60, Math.max(3, parsed));
}

function normalizeNavigationItems(value: Prisma.JsonValue | undefined) {
  if (!Array.isArray(value)) {
    return defaultHeaderNavigationItems;
  }

  const items = value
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
}

function normalizeHomeSeoSettings(value: Prisma.JsonValue | undefined): HomeSeoSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return defaultSiteSettings.homeSeoSettings;
  }

  const record = value as Record<string, unknown>;
  const permalink = String(record.permalink ?? "").trim();

  return {
    focusKeyword: String(record.focusKeyword ?? "").trim(),
    title: String(record.title ?? "").trim(),
    permalink: permalink.startsWith("/") ? permalink : defaultSiteSettings.homeSeoSettings.permalink,
    description: String(record.description ?? "").trim()
  };
}

function normalizeFooterLinks(value: unknown, fallback: FooterLink[]) {
  if (!Array.isArray(value)) {
    return fallback;
  }

  const links = value
    .map((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        return null;
      }

      const record = item as Record<string, unknown>;
      const label = String(record.label ?? "").trim();
      const href = String(record.href ?? "").trim();
      if (!label || !href || !isSafePublicHref(href)) {
        return null;
      }

      return { label, href };
    })
    .filter((item): item is FooterLink => Boolean(item));

  return links.length ? links : fallback;
}

function normalizeFooterSettings(value: Prisma.JsonValue | undefined): FooterSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return defaultFooterSettings;
  }

  const record = value as Record<string, unknown>;

  return {
    companyName: String(record.companyName ?? "").trim() || defaultFooterSettings.companyName,
    description: String(record.description ?? "").trim(),
    contactEmail: String(record.contactEmail ?? "").trim(),
    phone: String(record.phone ?? "").trim(),
    address: String(record.address ?? "").trim(),
    copyright: String(record.copyright ?? "").trim() || defaultFooterSettings.copyright,
    column1Title: String(record.column1Title ?? "").trim() || defaultFooterSettings.column1Title,
    column1Links: normalizeFooterLinks(record.column1Links, defaultFooterSettings.column1Links),
    column2Title: String(record.column2Title ?? "").trim() || defaultFooterSettings.column2Title,
    column2Links: normalizeFooterLinks(record.column2Links, defaultFooterSettings.column2Links),
    socialLinks: normalizeFooterLinks(record.socialLinks, defaultFooterSettings.socialLinks)
  };
}

async function getSettingValue(key: SiteSettingKey) {
  const setting = await prisma.systemSetting.findUnique({
    where: {
      key
    }
  });

  return readJsonString(setting?.value);
}

export async function getSiteSettings() {
  noStore();

  try {
    const [
      frontendSiteName,
      adminSiteName,
      headerNavigation,
      productsPerPage,
      homeSeoSettings,
      footerSettings
    ] = await Promise.all([
      getSettingValue("frontend_site_name"),
      getSettingValue("admin_site_name"),
      prisma.systemSetting.findUnique({
        where: {
          key: "header_navigation_items"
        }
      }),
      prisma.systemSetting.findUnique({
        where: {
          key: "products_per_page"
        }
      }),
      prisma.systemSetting.findUnique({
        where: {
          key: "home_seo_settings"
        }
      }),
      prisma.systemSetting.findUnique({
        where: {
          key: "footer_settings"
        }
      })
    ]);

    return {
      frontendSiteName: frontendSiteName ?? defaultSiteSettings.frontendSiteName,
      adminSiteName: adminSiteName ?? defaultSiteSettings.adminSiteName,
      headerNavigationItems: normalizeNavigationItems(headerNavigation?.value),
      productsPerPage: normalizeProductsPerPage(productsPerPage?.value),
      homeSeoSettings: normalizeHomeSeoSettings(homeSeoSettings?.value),
      footerSettings: normalizeFooterSettings(footerSettings?.value)
    };
  } catch {
    return defaultSiteSettings;
  }
}
