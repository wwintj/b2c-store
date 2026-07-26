import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  getLocalizedPublicSiteDescription,
  neutralFallbackSiteName,
  resolveAdminSiteName,
  resolveLocalizedLogoAlt,
  resolvePublicSiteName
} from "../src/lib/site-url";
import {
  defaultFooterSettings,
  defaultHeaderNavigationItems,
  ensureFaqFooterLink,
  ensureFaqHeaderNavigationItem,
  resolveFooterCopyright
} from "../src/lib/settings/site-settings";

async function run() {
  assert.equal(
    resolvePublicSiteName("Saved Brand", {
      NEXT_PUBLIC_SITE_NAME: "Public Env",
      SITE_NAME: "Server Env",
      STORE_NAME: "Store Env"
    }),
    "Saved Brand"
  );
  assert.equal(
    resolvePublicSiteName("", {
      NEXT_PUBLIC_SITE_NAME: "Public Env",
      SITE_NAME: "Server Env",
      STORE_NAME: "Store Env"
    }),
    "Public Env"
  );
  assert.equal(
    resolvePublicSiteName("", { SITE_NAME: "Server Env", STORE_NAME: "Store Env" }),
    "Server Env"
  );
  assert.equal(resolvePublicSiteName("", { STORE_NAME: "Store Env" }), "Store Env");
  assert.equal(resolvePublicSiteName("", {}), neutralFallbackSiteName);
  assert.equal(neutralFallbackSiteName, "Online Store");

  assert.equal(resolveAdminSiteName("Saved Admin", "Acme"), "Saved Admin");
  assert.equal(resolveAdminSiteName("", "Acme"), "Acme Admin");
  assert.equal(resolveLocalizedLogoAlt({ zh: "中文标志", en: "English mark" }, "zh", "Acme"), "中文标志");
  assert.equal(resolveLocalizedLogoAlt({ en: "English mark" }, "fr", "Acme"), "English mark");
  assert.equal(resolveLocalizedLogoAlt({}, "ar", "Acme"), "Acme");

  const descriptions = {
    zh: "探索 Acme 的产品、服务与企业信息。",
    en: "Explore products, services, and company information from Acme.",
    es: "Descubre los productos, servicios y la información de Acme.",
    fr: "Découvrez les produits, les services et les informations de Acme.",
    ru: "Ознакомьтесь с товарами, услугами и информацией о Acme.",
    ar: "استكشف منتجات Acme وخدماتها ومعلومات الشركة."
  };
  for (const [locale, expected] of Object.entries(descriptions)) {
    assert.equal(getLocalizedPublicSiteDescription(locale, "Acme"), expected);
  }
  assert.equal(getLocalizedPublicSiteDescription("unknown", "Acme"), descriptions.en);

  const navigationByPath = new Map(
    defaultHeaderNavigationItems.map((item) => [item.href, item])
  );
  assert.deepEqual(
    [
      navigationByPath.get("/products")?.labelZh,
      navigationByPath.get("/about-us")?.labelZh,
      navigationByPath.get("/blog")?.labelZh,
      navigationByPath.get("/faq")?.labelZh,
      navigationByPath.get("/contact-us")?.labelZh
    ],
    ["产品", "关于我们", "博客", "常见问题", "联系我们"]
  );
  assert.deepEqual(
    [
      navigationByPath.get("/products")?.labelEn,
      navigationByPath.get("/about-us")?.labelEn,
      navigationByPath.get("/blog")?.labelEn,
      navigationByPath.get("/faq")?.labelEn,
      navigationByPath.get("/contact-us")?.labelEn
    ],
    ["Products", "About Us", "Blog", "FAQ", "Contact Us"]
  );

  const savedNavigation = [
    {
      labelZh: "自定义产品",
      labelEn: "Custom products",
      href: "/products",
      enabled: false,
      sortOrder: 20
    }
  ];
  const withFaq = ensureFaqHeaderNavigationItem(savedNavigation);
  assert.equal(withFaq.find((item) => item.href === "/products")?.enabled, false);
  assert.equal(withFaq.filter((item) => item.href === "/faq").length, 1);
  assert.equal(ensureFaqHeaderNavigationItem(withFaq).filter((item) => item.href === "/faq").length, 1);

  assert.equal(defaultFooterSettings.companyName, "");
  assert.equal(defaultFooterSettings.description, "");
  assert.equal(defaultFooterSettings.copyright, "");
  assert.equal(defaultFooterSettings.column1Title, "产品");
  assert.equal(defaultFooterSettings.column2Links.some((link) => link.label === "常见问题"), true);
  const footerWithFaq = ensureFaqFooterLink(defaultFooterSettings.footerConfig);
  const customerService = footerWithFaq.columns.find((column) => column.id === "customer-service");
  assert.equal(customerService?.links.filter((link) => link.href === "/faq").length, 1);
  assert.equal(ensureFaqFooterLink(footerWithFaq).columns.find((column) => column.id === "customer-service")?.links.filter((link) => link.href === "/faq").length, 1);

  const copyrights = {
    zh: "© 2030 Acme。保留所有权利。",
    en: "© 2030 Acme. All rights reserved.",
    es: "© 2030 Acme. Todos los derechos reservados.",
    fr: "© 2030 Acme. Tous droits réservés.",
    ru: "© 2030 Acme. Все права защищены.",
    ar: "© 2030 Acme. جميع الحقوق محفوظة."
  } as const;
  for (const [locale, expected] of Object.entries(copyrights)) {
    assert.equal(
      resolveFooterCopyright({
        configuredCopyright: "",
        siteName: "Acme",
        locale: locale as keyof typeof copyrights,
        year: 2030
      }),
      expected
    );
  }
  assert.equal(
    resolveFooterCopyright({
      configuredCopyright: "Custom copyright",
      siteName: "Acme",
      locale: "zh",
      year: 2030
    }),
    "Custom copyright"
  );

  const [siteSettings, storefront, homepage, notificationSettings, metadata] = await Promise.all([
    readFile("src/lib/settings/site-settings.ts", "utf8"),
    readFile("src/components/storefront-shell.tsx", "utf8"),
    readFile("src/app/[locale]/page.tsx", "utf8"),
    readFile("src/lib/settings/notification-settings.ts", "utf8"),
    readFile("src/lib/seo/metadata.ts", "utf8")
  ]);
  assert.ok(siteSettings.includes("resolveAdminSiteName(adminSiteName, resolvedFrontendSiteName)"));
  assert.ok(storefront.includes("resolveFooterContactInfo"));
  assert.ok(storefront.includes("{footerContactInfo.companyName}"));
  assert.equal(storefront.includes("{footer.companyName || settings.frontendSiteName}"), false);
  assert.ok(storefront.includes("resolveLocalizedLogoAlt("));
  assert.ok(storefront.includes("resolveFooterCopyright({"));
  assert.ok(homepage.includes("heroTitle: siteSettings.frontendSiteName"));
  assert.ok(notificationSettings.includes("settings.emailFromName || resolvePublicSiteName(configuredSiteName)"));
  assert.ok(metadata.includes("getLocalizedPublicSiteDescription(locale, defaults.siteName)"));

  console.log("Global branding and default copy checks passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
