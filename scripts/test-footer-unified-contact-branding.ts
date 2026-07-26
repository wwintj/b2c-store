import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import type { Locale } from "../src/i18n/routing";
import { buildPageMetadata, type SeoSiteDefaults } from "../src/lib/seo/metadata";
import {
  buildFooterContactSummary,
  resolveFooterContactInfo
} from "../src/lib/settings/footer-contact-info";

const emptyContact = {
  companyName: "",
  contactEmail: "",
  phoneCountryCode: "",
  phoneNumber: "",
  phone: "",
  address: ""
};

const legacyFooter = {
  companyName: "Old Brand",
  contactEmail: "old@example.com",
  phone: "+86 10086",
  address: "Old address"
};

function testFooterResolution() {
  assert.deepEqual(
    resolveFooterContactInfo({
      contactSettings: {
        ...emptyContact,
        companyName: "SSRChina",
        contactEmail: "info@ssrchina.com",
        phoneCountryCode: "+1",
        phoneNumber: "9204746666",
        address: "西班牙 🇪🇸"
      },
      frontendSiteName: "SSRChina",
      footerSettings: { ...legacyFooter, companyName: "B2C Store" }
    }),
    {
      companyName: "SSRChina",
      contactEmail: "info@ssrchina.com",
      phone: "+1 9204746666",
      address: "西班牙 🇪🇸"
    }
  );

  assert.equal(
    resolveFooterContactInfo({
      contactSettings: emptyContact,
      frontendSiteName: "Example Store",
      footerSettings: legacyFooter
    }).companyName,
    "Example Store"
  );

  assert.equal(
    resolveFooterContactInfo({
      contactSettings: emptyContact,
      frontendSiteName: "",
      footerSettings: legacyFooter,
      fallbackSiteName: "Online Store"
    }).companyName,
    "Old Brand"
  );

  assert.deepEqual(
    resolveFooterContactInfo({
      contactSettings: {
        ...emptyContact,
        contactEmail: "new@example.com",
        phone: "+34 600 000 000",
        address: "New address"
      },
      frontendSiteName: "Example Store",
      footerSettings: legacyFooter
    }),
    {
      companyName: "Example Store",
      contactEmail: "new@example.com",
      phone: "+34 600 000 000",
      address: "New address"
    }
  );

  assert.deepEqual(
    resolveFooterContactInfo({
      contactSettings: emptyContact,
      frontendSiteName: "Example Store",
      footerSettings: legacyFooter
    }),
    {
      companyName: "Example Store",
      contactEmail: "old@example.com",
      phone: "+86 10086",
      address: "Old address"
    }
  );

  assert.deepEqual(buildFooterContactSummary(emptyContact), {
    companyName: "",
    contactEmail: "",
    phone: "",
    address: ""
  });
}

async function testFooterSourceBoundaries() {
  const [storefront, adminPage, adminForm, contactActions] = await Promise.all([
    readFile("src/components/storefront-shell.tsx", "utf8"),
    readFile("src/app/admin/settings/footer/page.tsx", "utf8"),
    readFile("src/components/admin/site-settings-form.tsx", "utf8"),
    readFile("src/lib/settings/contact-settings-actions.ts", "utf8")
  ]);

  assert(storefront.includes("resolveFooterContactInfo"));
  assert(storefront.includes("{footerContactInfo.companyName}"));
  assert(storefront.includes("footer.description"));
  assert(storefront.includes("footerContactInfo.contactEmail"));
  assert(storefront.includes("footerContactInfo.phone"));
  assert(storefront.includes("footerContactInfo.address"));
  assert.equal(storefront.includes("footer.companyName || settings.frontendSiteName"), false);
  assert.equal(storefront.includes("contactSettings.contactEmail || footer.contactEmail"), false);
  assert.equal(storefront.includes("contactSettings.address || footer.address"), false);
  for (const option of ["showDescription", "showContact", "showSocial"]) {
    assert(storefront.includes(`column.options.${option} !== false`));
  }
  assert(storefront.includes("getSocialMediaLinks(footer.socialLinks)"));
  assert(storefront.includes("localizedFooterText(column.title, locale)"));

  assert(adminPage.includes("getContactSettings"));
  assert(adminPage.includes("buildFooterContactSummary"));
  assert(adminPage.includes("contactSummary={contactSummary}"));
  assert.equal(adminPage.includes("contactSettings={contactSettings}"), false);
  assert(adminForm.includes("统一公开联系方式"));
  assert(adminForm.includes("当前公司名称"));
  assert(adminForm.includes("当前邮箱"));
  assert(adminForm.includes("当前电话"));
  assert(adminForm.includes("当前地址"));
  assert(adminForm.includes('href="/admin/settings/contact-channels"'));
  assert(adminForm.includes('value || "未配置"'));
  for (const field of ["companyName", "contactEmail", "phone", "address"]) {
    assert.equal(
      adminForm.includes(`name="${field}"`),
      false,
      `Footer form must not introduce a duplicate ${field} editor`
    );
  }
  assert(contactActions.includes('revalidatePath("/", "layout")'));
}

async function testHomepageTwitterUrl() {
  const siteDefaults: SeoSiteDefaults = {
    siteName: "Example Store",
    description: "Example description",
    hasConfiguredDescription: true,
    homeTitle: "Example Store",
    defaultOgImage: "",
    siteUrl: "https://example.com",
    indexingEnabled: true,
    noindex: {
      paths: ["/search", "/cart", "/checkout", "/account"],
      extraPaths: []
    }
  };
  const locales: Locale[] = ["zh", "en", "es", "fr", "ru", "ar"];
  const expectedCanonicalByLocale: Record<Locale, string> = {
    zh: "https://example.com/",
    en: "https://example.com/en",
    es: "https://example.com/es",
    fr: "https://example.com/fr",
    ru: "https://example.com/ru",
    ar: "https://example.com/ar"
  };

  for (const locale of locales) {
    const metadata = await buildPageMetadata({
      locale,
      path: "/",
      title: "Homepage",
      includeTwitterUrl: true,
      siteDefaults
    });
    const canonical = metadata.alternates?.canonical;
    assert.equal(canonical, expectedCanonicalByLocale[locale]);
    assert.equal(metadata.openGraph?.url, canonical);
    assert.equal(metadata.other?.["twitter:url"], canonical);
  }

  const regularPage = await buildPageMetadata({
    locale: "en",
    path: "/products",
    title: "Products",
    siteDefaults
  });
  assert.equal(regularPage.other?.["twitter:url"], undefined);

  const [homepageSeo, metadataSource] = await Promise.all([
    readFile("src/lib/seo/homepage-seo.ts", "utf8"),
    readFile("src/lib/seo/metadata.ts", "utf8")
  ]);
  assert(homepageSeo.includes("includeTwitterUrl: true"));
  assert(metadataSource.includes('"twitter:url": canonical'));
  assert.equal(homepageSeo.includes("ssrchina.com"), false);
  assert.equal(metadataSource.includes("ssrchina.com"), false);
}

async function run() {
  testFooterResolution();
  await testFooterSourceBoundaries();
  await testHomepageTwitterUrl();
  console.log("Footer unified contact branding and homepage twitter:url checks passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
