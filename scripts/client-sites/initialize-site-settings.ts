import type { Prisma, PrismaClient } from "@prisma/client";
import { getPublicSiteUrl } from "../../src/lib/site-url";

type SettingInput = {
  key: string;
  value: Prisma.InputJsonValue;
  description: string;
};

const args = new Set(process.argv.slice(2));
const settingKeys = [
  "frontend_site_name",
  "admin_site_name",
  "header_branding",
  "home_seo_settings",
  "home_content_settings",
  "footer_settings",
  "contact_settings",
  "cart_settings",
  "seo.settings"
] as const;

function usage() {
  console.log(`Initialize non-secret brand/content settings for one independent client site.

Usage:
  pnpm exec tsx scripts/client-sites/initialize-site-settings.ts [--dry-run] [--force]

Input is read from CLIENT_SITE_*, CLIENT_BRAND_NAME, CLIENT_SEO_*, CLIENT_HOME_*,
CLIENT_FOOTER_*, CLIENT_CONTACT_*, CLIENT_ENABLE_CART, and CLIENT_SHOW_PRICES.
Existing settings are preserved unless --force or CLIENT_SITE_INIT_FORCE=true is used.
No product, order, user, administrator, payment, or secret setting is touched.`);
}

if (args.has("--help") || args.has("-h")) {
  usage();
  process.exit(0);
}

for (const arg of args) {
  if (!['--dry-run', '--force'].includes(arg)) {
    throw new Error(`Unknown argument: ${arg}`);
  }
}

function env(name: string) {
  return process.env[name]?.trim() ?? "";
}

function safeText(name: string, fallback = "", maxLength = 1000) {
  const value = env(name) || fallback;
  if (/\r|\n/.test(value)) throw new Error(`${name} cannot contain line breaks.`);
  if (value.length > maxLength) throw new Error(`${name} exceeds ${maxLength} characters.`);
  return value;
}

function booleanInput(name: string, fallback = false) {
  const value = env(name).toLowerCase();
  if (!value) return fallback;
  if (value === "true") return true;
  if (value === "false") return false;
  throw new Error(`${name} must be true or false.`);
}

function titleFromSlug(slug: string) {
  return slug
    .split("-")
    .filter(Boolean)
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(" ");
}

function localized(value: string) {
  return {
    zh: value,
    en: value,
    es: value,
    fr: value,
    ru: value,
    ar: value
  };
}

function collectInputs() {
  const slug = safeText("CLIENT_SITE_SLUG", env("SITE_NAME"), 63).toLowerCase();
  if (!/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(slug)) {
    throw new Error("CLIENT_SITE_SLUG must be a safe lowercase site slug.");
  }

  const configuredSiteUrl = env("CLIENT_SITE_URL") || getPublicSiteUrl();
  const siteUrl = safeText("CLIENT_SITE_URL", configuredSiteUrl, 500).replace(/\/+$/, "");
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(siteUrl);
  } catch {
    throw new Error("CLIENT_SITE_URL must be a valid HTTP(S) URL.");
  }
  if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
    throw new Error("CLIENT_SITE_URL must use HTTP(S).");
  }

  const domain = safeText("CLIENT_SITE_DOMAIN", parsedUrl.hostname, 253).toLowerCase();
  if (domain !== parsedUrl.hostname.toLowerCase()) {
    throw new Error("CLIENT_SITE_DOMAIN must match CLIENT_SITE_URL.");
  }

  const siteName = safeText("CLIENT_SITE_NAME", titleFromSlug(slug), 200);
  const brandName = safeText("CLIENT_BRAND_NAME", siteName, 200);
  const defaultDescription = `Official online store for ${brandName}.`;
  const contactEmail = safeText("CLIENT_CONTACT_EMAIL", "", 320).toLowerCase();
  if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
    throw new Error("CLIENT_CONTACT_EMAIL must be a valid email address or empty.");
  }
  const phone = safeText("CLIENT_CONTACT_PHONE", "", 50);
  const whatsapp = safeText("CLIENT_CONTACT_WHATSAPP", "", 50);
  const contactPattern = /^[+()\d\s.-]*$/;
  if (!contactPattern.test(phone)) throw new Error("CLIENT_CONTACT_PHONE contains unsupported characters.");
  if (!contactPattern.test(whatsapp)) throw new Error("CLIENT_CONTACT_WHATSAPP contains unsupported characters.");

  return {
    slug,
    domain,
    siteUrl,
    siteName,
    brandName,
    seoTitle: safeText("CLIENT_SEO_TITLE", `${brandName} | Official Store`, 200),
    seoDescription: safeText("CLIENT_SEO_DESCRIPTION", defaultDescription, 500),
    homeEyebrow: safeText("CLIENT_HOME_EYEBROW", brandName, 200),
    homeTitle: safeText("CLIENT_HOME_TITLE", brandName, 200),
    homeDescription: safeText("CLIENT_HOME_DESCRIPTION", defaultDescription, 1000),
    browseProducts: safeText("CLIENT_BROWSE_PRODUCTS_TEXT", "Browse products", 100),
    contactButton: safeText("CLIENT_CONTACT_BUTTON_TEXT", "Contact us", 100),
    serviceTitle: safeText("CLIENT_SERVICE_TITLE", "Services and consultation", 200),
    serviceDescription: safeText(
      "CLIENT_SERVICE_DESCRIPTION",
      `Explore products and services from ${brandName}.`,
      1000
    ),
    contactTitle: safeText("CLIENT_CONTACT_SECTION_TITLE", "Need more information?", 200),
    contactDescription: safeText(
      "CLIENT_CONTACT_SECTION_DESCRIPTION",
      `Contact ${brandName} for product and service information.`,
      1000
    ),
    footerCompanyName: safeText("CLIENT_FOOTER_COMPANY_NAME", brandName, 200),
    contactEmail,
    phone,
    whatsapp,
    enableCart: booleanInput("CLIENT_ENABLE_CART", false),
    showPrices: booleanInput("CLIENT_SHOW_PRICES", false)
  };
}

function buildSettings(
  input: ReturnType<typeof collectInputs>,
  defaults: {
    contact: Record<string, unknown>;
    footer: Record<string, unknown>;
    headerBranding: Record<string, unknown>;
  }
): SettingInput[] {
  const commerceEnabled = input.enableCart && input.showPrices;
  const year = new Date().getFullYear();
  return [
    {
      key: "frontend_site_name",
      value: input.siteName,
      description: "Frontend website title."
    },
    {
      key: "admin_site_name",
      value: `${input.siteName} Admin`,
      description: "Admin system title."
    },
    {
      key: "header_branding",
      value: {
        ...defaults.headerBranding,
        logoAlt: localized(input.brandName),
        mobileShortSiteName: localized(input.brandName)
      },
      description: "Frontend header branding and favicon settings."
    },
    {
      key: "home_seo_settings",
      value: {
        focusKeyword: input.brandName,
        title: input.seoTitle,
        permalink: "/",
        description: input.seoDescription
      },
      description: "Homepage SEO settings."
    },
    {
      key: "home_content_settings",
      value: {
        eyebrow: input.homeEyebrow,
        title: input.homeTitle,
        description: input.homeDescription,
        browseProducts: input.browseProducts,
        contactButton: input.contactButton,
        contactTitle: input.contactTitle,
        contactDescription: input.contactDescription,
        servicesEyebrow: input.brandName,
        servicesTitle: input.serviceTitle,
        servicesDescription: input.serviceDescription
      },
      description: "Homepage storefront brand content."
    },
    {
      key: "footer_settings",
      value: {
        ...defaults.footer,
        companyName: input.footerCompanyName,
        description: input.homeDescription,
        contactEmail: input.contactEmail,
        phone: input.phone,
        copyright: `© ${year} ${input.footerCompanyName}. All rights reserved.`
      },
      description: "Storefront footer settings."
    },
    {
      key: "contact_settings",
      value: {
        ...defaults.contact,
        recipientEmail: input.contactEmail,
        companyName: input.brandName,
        contactEmail: input.contactEmail,
        phoneCountryCode: "",
        phoneNumber: "",
        phone: input.phone,
        showFloatingPhone: Boolean(input.phone),
        whatsappCountryCode: "",
        whatsappNumber: "",
        whatsapp: input.whatsapp,
        showFloatingWhatsapp: Boolean(input.whatsapp),
        wechatId: "",
        wechat: "",
        showFloatingWechat: false,
        address: "",
        businessHours: ""
      },
      description: "Controls storefront contact page profile and form behavior."
    },
    {
      key: "cart_settings",
      value: {
        enabled: commerceEnabled,
        showPrices: input.showPrices
      },
      description: "Controls storefront cart, account, and price visibility."
    },
    {
      key: "seo.settings",
      value: {
        enabled: true,
        siteUrl: input.siteUrl,
        defaultTitle: input.seoTitle,
        defaultDescription: input.seoDescription,
        defaultOgImage: "",
        sitemap: {
          enabled: true,
          includeHome: true,
          includeProducts: true,
          includeProductDetails: true,
          includeBlog: true,
          includeBlogPosts: true,
          includeAbout: true,
          includeContact: true,
          revalidateSeconds: 3600
        },
        robots: {
          enabled: true,
          includeSitemap: true,
          disallowPaths: ["/admin/", "/account/", "/cart", "/checkout/", "/api/", "/login", "/register"],
          allowPaths: ["/", "/products", "/blog", "/about-us", "/contact-us"]
        },
        noindex: {
          paths: ["/admin", "/account", "/cart", "/checkout", "/login", "/register", "/api"],
          extraPaths: []
        },
        indexingEnabled: true
      },
      description: "Controls storefront SEO metadata, sitemap, robots, and noindex defaults."
    }
  ];
}

async function writeSetting(prisma: PrismaClient, setting: SettingInput, force: boolean) {
  const existing = await prisma.systemSetting.findUnique({
    where: { key: setting.key },
    select: { id: true }
  });

  if (existing && !force) {
    console.log(`[SKIP] ${setting.key} already exists.`);
    return "skipped" as const;
  }
  if (existing) {
    await prisma.systemSetting.update({
      where: { key: setting.key },
      data: { value: setting.value, description: setting.description }
    });
    console.log(`[UPDATE] ${setting.key}`);
    return "updated" as const;
  }

  await prisma.systemSetting.create({ data: setting });
  console.log(`[CREATE] ${setting.key}`);
  return "created" as const;
}

async function main() {
  const input = collectInputs();
  const dryRun = args.has("--dry-run") || booleanInput("CLIENT_SITE_INIT_DRY_RUN", false);
  const force = args.has("--force") || booleanInput("CLIENT_SITE_INIT_FORCE", false);

  console.log("Client site onboarding plan");
  console.log(`  site:        ${input.slug}`);
  console.log(`  domain:      ${input.domain}`);
  console.log(`  site URL:    ${input.siteUrl}`);
  console.log(`  site name:   ${input.siteName}`);
  console.log(`  brand name:  ${input.brandName}`);
  console.log(`  cart:        ${input.enableCart ? "requested" : "disabled"}`);
  console.log(`  prices:      ${input.showPrices ? "requested" : "hidden"}`);
  console.log(`  contact:     email=${input.contactEmail ? "set" : "empty"}, phone=${input.phone ? "set" : "empty"}, whatsapp=${input.whatsapp ? "set" : "empty"}`);
  console.log(`  mode:        ${dryRun ? "dry-run" : force ? "force update" : "create missing only"}`);

  if (dryRun) {
    settingKeys.forEach((key) => console.log(`[PLAN] ${key}`));
    console.log("DRY RUN: no database connection or setting write was performed.");
    return;
  }

  if (force) {
    console.warn("FORCE mode: the listed brand/content settings will be updated. Products, orders, users, administrators, and payment settings remain untouched.");
  }

  const [prismaModule, contactModule, siteModule] = await Promise.all([
    import("../../src/lib/prisma"),
    import("../../src/lib/settings/contact-settings"),
    import("../../src/lib/settings/site-settings")
  ]);
  const prisma = prismaModule.prisma;
  const settings = buildSettings(input, {
    contact: contactModule.defaultContactSettings,
    footer: siteModule.defaultFooterSettings,
    headerBranding: siteModule.defaultHeaderBrandingSettings
  });
  try {
    const results = [];
    for (const setting of settings) {
      results.push(await writeSetting(prisma, setting, force));
    }

    console.log(`Site brand initialized: ${input.brandName}`);
    console.log(`Summary: created=${results.filter((item) => item === "created").length} updated=${results.filter((item) => item === "updated").length} skipped=${results.filter((item) => item === "skipped").length}`);
  } finally {
    await prisma.$disconnect();
  }
}

main()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error(`Failed to initialize site settings: ${message}`);
    process.exitCode = 1;
  });
