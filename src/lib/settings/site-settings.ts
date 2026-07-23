import { unstable_noStore as noStore } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  getPublicSiteName,
  resolveAdminSiteName,
  resolvePublicSiteName
} from "@/lib/site-url";
import {
  createDefaultSocialMediaLinks,
  normalizeSocialMediaLinks,
  type SocialMediaLinksSettings
} from "@/lib/settings/social-media-settings";
import {
  defaultSiteTimeZone,
  normalizeSiteTimeZone,
  siteTimeZoneSettingKey
} from "@/lib/site-time-zone";
import {
  defaultHomepageContentSettings,
  type HomepageContentSettings
} from "@/lib/homepage-content";
import { normalizeHomepageContentSettings } from "@/lib/settings/homepage-content-settings";

export type HeaderNavigationItem = {
  labelZh: string;
  labelEn: string;
  href: string;
  enabled: boolean;
  sortOrder: number;
};

export type HeaderBrandingSettings = {
  desktopLogoUrl: string;
  mobileLogoUrl: string;
  faviconUrl: string;
  logoAlt: FooterLocalizedText;
  mobileShortSiteName: FooterLocalizedText;
  showMobileLanguageShortcut: boolean;
};

export type HomeSeoSettings = {
  focusKeyword: string;
  title: string;
  permalink: string;
  description: string;
};

export type HomeContentSettings = HomepageContentSettings;

export type FooterLink = {
  label: string;
  href: string;
  openInNewTab?: boolean;
};

export type FooterLocale = "zh" | "en" | "es" | "fr" | "ru" | "ar";

export type FooterLocalizedText = Partial<Record<FooterLocale, string>>;

export type FooterColumnType =
  | "companyInfo"
  | "customLinks"
  | "productCategories"
  | "legalPages";

export type FooterConfigLink = {
  id: string;
  enabled: boolean;
  sortOrder: number;
  label: FooterLocalizedText;
  href: string;
  openInNewTab: boolean;
};

export type FooterColumn = {
  id: string;
  type: FooterColumnType;
  enabled: boolean;
  sortOrder: number;
  title: FooterLocalizedText;
  links: FooterConfigLink[];
  options: {
    maxItems?: number;
    showDescription?: boolean;
    showContact?: boolean;
    showSocial?: boolean;
  };
};

export type FooterConfig = {
  columns: FooterColumn[];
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
  socialLinks: SocialMediaLinksSettings;
  footerConfig: FooterConfig;
};

export function resolveFooterCopyright({
  configuredCopyright,
  siteName,
  locale,
  year
}: {
  configuredCopyright?: string | null;
  siteName: string;
  locale: FooterLocale;
  year: number;
}) {
  const configured = configuredCopyright?.trim();
  if (configured) return configured;

  const fallbacks: Record<FooterLocale, string> = {
    zh: `© ${year} ${siteName}。保留所有权利。`,
    en: `© ${year} ${siteName}. All rights reserved.`,
    es: `© ${year} ${siteName}. Todos los derechos reservados.`,
    fr: `© ${year} ${siteName}. Tous droits réservés.`,
    ru: `© ${year} ${siteName}. Все права защищены.`,
    ar: `© ${year} ${siteName}. جميع الحقوق محفوظة.`
  };

  return fallbacks[locale] || fallbacks.en;
}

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
    labelZh: "博客",
    labelEn: "Blog",
    href: "/blog",
    enabled: true,
    sortOrder: 40
  },
  {
    labelZh: "常见问题",
    labelEn: "FAQ",
    href: "/faq",
    enabled: true,
    sortOrder: 45
  },
  {
    labelZh: "联系我们",
    labelEn: "Contact Us",
    href: "/contact-us",
    enabled: true,
    sortOrder: 50
  }
];

export const defaultHeaderBrandingSettings: HeaderBrandingSettings = {
  desktopLogoUrl: "",
  mobileLogoUrl: "",
  faviconUrl: "",
  logoAlt: {},
  mobileShortSiteName: {},
  showMobileLanguageShortcut: true
};

export const defaultFooterSettings: FooterSettings = {
  companyName: "",
  description: "",
  contactEmail: "",
  phone: "",
  address: "",
  copyright: "",
  column1Title: "产品",
  column1Links: [{ label: "产品", href: "/products" }],
  column2Title: "公司",
  column2Links: [
    { label: "关于我们", href: "/about-us" },
    { label: "博客", href: "/blog" },
    { label: "常见问题", href: "/faq" },
    { label: "联系我们", href: "/contact-us" },
    { label: "Privacy Policy", href: "/privacy-policy" },
    { label: "Terms of Service", href: "/terms-of-service" },
    { label: "Shipping Policy", href: "/shipping-policy" },
    { label: "Refund Policy", href: "/refund-policy" },
    { label: "Payment Policy", href: "/payment-policy" }
  ],
  socialLinks: createDefaultSocialMediaLinks(),
  footerConfig: {
    columns: [
      {
        id: "company-info",
        type: "companyInfo",
        enabled: true,
        sortOrder: 10,
        title: {
          zh: "公司信息",
          en: "Company",
          es: "Empresa",
          fr: "Entreprise",
          ru: "Компания",
          ar: "الشركة"
        },
        links: [],
        options: {
          showDescription: true,
          showContact: true,
          showSocial: true
        }
      },
      {
        id: "product-categories",
        type: "productCategories",
        enabled: true,
        sortOrder: 20,
        title: {
          zh: "产品分类",
          en: "Products",
          es: "Productos",
          fr: "Produits",
          ru: "Товары",
          ar: "المنتجات"
        },
        links: [],
        options: {
          maxItems: 12
        }
      },
      {
        id: "customer-service",
        type: "customLinks",
        enabled: true,
        sortOrder: 30,
        title: {
          zh: "客户服务",
          en: "Customer Service",
          es: "Atención al cliente",
          fr: "Service client",
          ru: "Поддержка",
          ar: "خدمة العملاء"
        },
        links: [
          {
            id: "contact-us",
            enabled: true,
            sortOrder: 10,
            label: {
              zh: "联系我们",
              en: "Contact Us",
              es: "Contacto",
              fr: "Contact",
              ru: "Связаться",
              ar: "اتصل بنا"
            },
            href: "/contact-us",
            openInNewTab: false
          },
          {
            id: "faq",
            enabled: true,
            sortOrder: 15,
            label: {
              zh: "常见问题",
              en: "FAQ",
              es: "Preguntas frecuentes",
              fr: "FAQ",
              ru: "Частые вопросы",
              ar: "الأسئلة الشائعة"
            },
            href: "/faq",
            openInNewTab: false
          },
          {
            id: "my-account",
            enabled: true,
            sortOrder: 20,
            label: {
              zh: "我的账户",
              en: "My Account",
              es: "Mi cuenta",
              fr: "Mon compte",
              ru: "Мой аккаунт",
              ar: "حسابي"
            },
            href: "/account",
            openInNewTab: false
          },
          {
            id: "orders",
            enabled: true,
            sortOrder: 30,
            label: {
              zh: "我的订单",
              en: "Orders",
              es: "Pedidos",
              fr: "Commandes",
              ru: "Заказы",
              ar: "الطلبات"
            },
            href: "/account/orders",
            openInNewTab: false
          }
        ],
        options: {}
      },
      {
        id: "legal-pages",
        type: "legalPages",
        enabled: true,
        sortOrder: 40,
        title: {
          zh: "法律政策",
          en: "Legal",
          es: "Legal",
          fr: "Mentions légales",
          ru: "Правовая информация",
          ar: "القوانين والسياسات"
        },
        links: [],
        options: {}
      }
    ]
  }
};

export const defaultSiteSettings = {
  frontendSiteName: getPublicSiteName(),
  adminSiteName: resolveAdminSiteName("", getPublicSiteName()),
  siteTimeZone: defaultSiteTimeZone,
  headerNavigationItems: defaultHeaderNavigationItems,
  headerBranding: defaultHeaderBrandingSettings,
  productsPerPage: 9,
  homeSeoSettings: {
    focusKeyword: "",
    title: "",
    permalink: "/",
    description: ""
  } satisfies HomeSeoSettings,
  homeContentSettings: defaultHomepageContentSettings,
  footerSettings: defaultFooterSettings
};

type SiteSettingKey =
  | "frontend_site_name"
  | "admin_site_name"
  | typeof siteTimeZoneSettingKey
  | "header_navigation_items"
  | "header_branding"
  | "products_per_page"
  | "home_seo_settings"
  | "home_content_settings"
  | "footer_settings";

function readJsonString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function readJsonNumber(value: unknown) {
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : null;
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

  return ensureFaqHeaderNavigationItem(items.length > 0 ? items : defaultHeaderNavigationItems);
}

export function ensureFaqHeaderNavigationItem(items: HeaderNavigationItem[]) {
  if (items.some((item) => item.href === "/faq")) {
    return items;
  }

  const faqItem = defaultHeaderNavigationItems.find((item) => item.href === "/faq");
  return faqItem
    ? [...items, { ...faqItem }].sort((left, right) => left.sortOrder - right.sortOrder)
    : items;
}

function normalizeHeaderImageUrl(value: unknown) {
  const url = String(value ?? "").trim().slice(0, 2000);
  return url.startsWith("/") || url.startsWith("https://") || url.startsWith("http://")
    ? url
    : "";
}

function normalizeHeaderLocalizedText(value: unknown): FooterLocalizedText {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const record = value as Record<string, unknown>;
  return (["zh", "en", "es", "fr", "ru", "ar"] as const).reduce<FooterLocalizedText>((result, locale) => {
    const text = String(record[locale] ?? "").trim().slice(0, 200);
    if (text) result[locale] = text;
    return result;
  }, {});
}

function normalizeHeaderBranding(value: Prisma.JsonValue | undefined): HeaderBrandingSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return defaultHeaderBrandingSettings;
  }
  const record = value as Record<string, unknown>;
  return {
    desktopLogoUrl: normalizeHeaderImageUrl(record.desktopLogoUrl),
    mobileLogoUrl: normalizeHeaderImageUrl(record.mobileLogoUrl),
    faviconUrl: normalizeHeaderImageUrl(record.faviconUrl),
    logoAlt: normalizeHeaderLocalizedText(record.logoAlt),
    mobileShortSiteName: normalizeHeaderLocalizedText(record.mobileShortSiteName),
    showMobileLanguageShortcut: record.showMobileLanguageShortcut !== false
  };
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

function normalizeFooterLocalizedText(value: unknown, fallback: FooterLocalizedText) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return fallback;
  }

  const record = value as Record<string, unknown>;
  const locales: FooterLocale[] = ["zh", "en", "es", "fr", "ru", "ar"];

  return locales.reduce<FooterLocalizedText>((result, locale) => {
    const text = String(record[locale] ?? "").trim();
    if (text) {
      result[locale] = text;
    }
    return result;
  }, {});
}

function normalizeFooterConfigLinks(value: unknown, fallback: FooterConfigLink[]) {
  if (!Array.isArray(value)) {
    return fallback;
  }

  const links = value
    .map((item, index) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        return null;
      }

      const record = item as Record<string, unknown>;
      const href = String(record.href ?? "").trim();
      if (!href || !isSafePublicHref(href)) {
        return null;
      }

      return {
        id: String(record.id ?? "").trim() || `footer-link-${index + 1}`,
        enabled: record.enabled !== false,
        sortOrder: Number.isFinite(Number(record.sortOrder)) ? Number(record.sortOrder) : (index + 1) * 10,
        label: normalizeFooterLocalizedText(record.label, {}),
        href,
        openInNewTab: Boolean(record.openInNewTab)
      };
    })
    .filter((item): item is FooterConfigLink => Boolean(item))
    .sort((left, right) => left.sortOrder - right.sortOrder);

  return links.length ? links : fallback;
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

function normalizeFooterColumns(value: unknown, fallback: FooterColumn[]) {
  if (!Array.isArray(value)) {
    return fallback;
  }

  const fallbackById = new Map(fallback.map((column) => [column.id, column]));
  const columns = value
    .map((item, index): FooterColumn | null => {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        return null;
      }

      const record = item as Record<string, unknown>;
      const id = String(record.id ?? "").trim() || `footer-column-${index + 1}`;
      const fallbackColumn = fallbackById.get(id);
      const options =
        record.options && typeof record.options === "object" && !Array.isArray(record.options)
          ? (record.options as FooterColumn["options"])
          : fallbackColumn?.options ?? {};

      return {
        id,
        type: normalizeFooterColumnType(record.type),
        enabled: record.enabled !== false,
        sortOrder: Number.isFinite(Number(record.sortOrder)) ? Number(record.sortOrder) : (index + 1) * 10,
        title: normalizeFooterLocalizedText(record.title, fallbackColumn?.title ?? {}),
        links: normalizeFooterConfigLinks(record.links, fallbackColumn?.links ?? []),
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

  return columns.length ? columns : fallback;
}

function normalizeFooterConfig(value: unknown): FooterConfig {
  const fallback = defaultFooterSettings.footerConfig.columns;

  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return defaultFooterSettings.footerConfig;
  }

  const record = value as Record<string, unknown>;
  return ensureFaqFooterLink({
    columns: normalizeFooterColumns(record.columns, fallback)
  });
}

export function ensureFaqFooterLink(config: FooterConfig): FooterConfig {
  const faqLink = defaultFooterSettings.footerConfig.columns
    .find((column) => column.id === "customer-service")
    ?.links.find((link) => link.href === "/faq");
  if (!faqLink) return config;

  let changed = false;
  const columns = config.columns.map((column) => {
    if (column.id !== "customer-service" || column.type !== "customLinks") {
      return column;
    }
    if (column.links.some((link) => link.href === "/faq")) {
      return column;
    }
    changed = true;
    return {
      ...column,
      links: [...column.links, { ...faqLink, label: { ...faqLink.label } }]
        .sort((left, right) => left.sortOrder - right.sortOrder)
    };
  });

  return changed ? { columns } : config;
}

function normalizeFooterSettings(value: Prisma.JsonValue | undefined): FooterSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return defaultFooterSettings;
  }

  const record = value as Record<string, unknown>;

  return {
    companyName: String(record.companyName ?? "").trim(),
    description: String(record.description ?? "").trim(),
    contactEmail: String(record.contactEmail ?? "").trim(),
    phone: String(record.phone ?? "").trim(),
    address: String(record.address ?? "").trim(),
    copyright: String(record.copyright ?? "").trim(),
    column1Title: String(record.column1Title ?? "").trim() || defaultFooterSettings.column1Title,
    column1Links: normalizeFooterLinks(record.column1Links, defaultFooterSettings.column1Links),
    column2Title: String(record.column2Title ?? "").trim() || defaultFooterSettings.column2Title,
    column2Links: normalizeFooterLinks(record.column2Links, defaultFooterSettings.column2Links),
    socialLinks: normalizeSocialMediaLinks(record.socialLinks),
    footerConfig: normalizeFooterConfig(record.footerConfig ?? record.columns)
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
      siteTimeZone,
      headerNavigation,
      headerBranding,
      productsPerPage,
      homeSeoSettings,
      homeContentSettings,
      footerSettings
    ] = await Promise.all([
      getSettingValue("frontend_site_name"),
      getSettingValue("admin_site_name"),
      getSettingValue(siteTimeZoneSettingKey),
      prisma.systemSetting.findUnique({
        where: {
          key: "header_navigation_items"
        }
      }),
      prisma.systemSetting.findUnique({
        where: {
          key: "header_branding"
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
          key: "home_content_settings"
        }
      }),
      prisma.systemSetting.findUnique({
        where: {
          key: "footer_settings"
        }
      })
    ]);

    const resolvedFrontendSiteName = resolvePublicSiteName(frontendSiteName);

    return {
      frontendSiteName: resolvedFrontendSiteName,
      adminSiteName: resolveAdminSiteName(adminSiteName, resolvedFrontendSiteName),
      siteTimeZone: normalizeSiteTimeZone(siteTimeZone),
      headerNavigationItems: normalizeNavigationItems(headerNavigation?.value),
      headerBranding: normalizeHeaderBranding(headerBranding?.value),
      productsPerPage: normalizeProductsPerPage(productsPerPage?.value),
      homeSeoSettings: normalizeHomeSeoSettings(homeSeoSettings?.value),
      homeContentSettings: normalizeHomepageContentSettings(homeContentSettings?.value),
      footerSettings: normalizeFooterSettings(footerSettings?.value)
    };
  } catch {
    return defaultSiteSettings;
  }
}
