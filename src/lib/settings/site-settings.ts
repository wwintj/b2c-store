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
  } satisfies HomeSeoSettings
};

type SiteSettingKey =
  | "frontend_site_name"
  | "admin_site_name"
  | "header_navigation_items"
  | "products_per_page"
  | "home_seo_settings";

function readJsonString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function readJsonNumber(value: unknown) {
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : null;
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
    const [frontendSiteName, adminSiteName, headerNavigation, productsPerPage, homeSeoSettings] =
      await Promise.all([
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
        })
      ]);

    return {
      frontendSiteName: frontendSiteName ?? defaultSiteSettings.frontendSiteName,
      adminSiteName: adminSiteName ?? defaultSiteSettings.adminSiteName,
      headerNavigationItems: normalizeNavigationItems(headerNavigation?.value),
      productsPerPage: normalizeProductsPerPage(productsPerPage?.value),
      homeSeoSettings: normalizeHomeSeoSettings(homeSeoSettings?.value)
    };
  } catch {
    return defaultSiteSettings;
  }
}
