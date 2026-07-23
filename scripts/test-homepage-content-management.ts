import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { routing, type Locale } from "../src/i18n/routing";
import {
  applyHomepageContentDraft,
  createEmptyHomepageContentLocale,
  homepageContentFields,
  homepageContentSelectionKey,
  type HomepageContentLocale
} from "../src/lib/homepage-content";
import {
  buildHomepageContentStorageValue,
  normalizeHomepageContentSettings,
  resolveHomepageContentField,
  resolveHomepageContentLocale
} from "../src/lib/settings/homepage-content-settings";

function localized(prefix: string): HomepageContentLocale {
  return Object.fromEntries(
    homepageContentFields.map((field) => [field, `${prefix}-${field}`])
  ) as HomepageContentLocale;
}

async function main() {
  const legacyRaw = {
    eyebrow: "Legacy eyebrow",
    title: "Legacy title",
    description: "Legacy description",
    browseProducts: "Legacy browse",
    contactButton: "Legacy contact",
    contactTitle: "Legacy CTA",
    contactDescription: "Legacy CTA description",
    servicesEyebrow: "Legacy services eyebrow",
    servicesTitle: "Legacy services",
    servicesDescription: "Legacy services description",
    futureFlag: "preserve-me"
  };
  const legacy = normalizeHomepageContentSettings(legacyRaw);
  assert.equal(legacy.version, 2);
  assert.equal(legacy.legacy.title, "Legacy title");
  assert.equal(legacy.sections.featuredProductsEnabled, true);
  for (const locale of routing.locales) {
    for (const field of homepageContentFields) {
      assert.equal(legacy.locales[locale][field], "", "legacy copy must not be copied into locale inputs");
    }
  }
  assert.equal(resolveHomepageContentField(legacy, "zh", "heroTitle", "Static title"), "Legacy title");
  assert.equal(resolveHomepageContentField(legacy, "es", "featuredProductsTitle", "Static products"), "Static products");

  const settings = normalizeHomepageContentSettings({
    ...legacyRaw,
    version: 2,
    sections: { blogEnabled: false },
    locales: {
      en: { heroTitle: "English title", servicesTitle: "English services" },
      zh: { heroTitle: "中文标题" }
    },
    legacy: { ...legacyRaw, title: "Stored legacy title" }
  });
  assert.equal(settings.locales.zh.heroTitle, "中文标题");
  assert.equal(settings.locales.zh.heroDescription, "");
  assert.equal(resolveHomepageContentField(settings, "zh", "heroTitle", "Static"), "中文标题");
  assert.equal(resolveHomepageContentField(settings, "fr", "heroTitle", "Static"), "English title");
  assert.equal(resolveHomepageContentField(settings, "fr", "contactCtaTitle", "Static"), "Legacy CTA");
  assert.equal(resolveHomepageContentField(settings, "fr", "featuredProductsTitle", "Static"), "Static");
  assert.equal(settings.sections.blogEnabled, false);
  assert.equal(settings.sections.servicesEnabled, true);

  const staticFallback = localized("static");
  const resolved = resolveHomepageContentLocale(settings, "fr", staticFallback);
  assert.equal(resolved.heroTitle, "English title");
  assert.equal(resolved.servicesTitle, "English services");
  assert.equal(resolved.featuredProductsTitle, "static-featuredProductsTitle");

  const saved = buildHomepageContentStorageValue(
    legacyRaw,
    settings.sections,
    settings.locales
  ) as Record<string, unknown>;
  assert.equal(saved.futureFlag, "preserve-me");
  assert.equal((saved.legacy as Record<string, unknown>).title, "Legacy title");
  assert.equal(saved.version, 2);

  const current = Object.fromEntries(
    routing.locales.map((locale) => [locale, createEmptyHomepageContentLocale()])
  ) as Record<Locale, HomepageContentLocale>;
  current.zh.heroTitle = "人工标题";
  const draft = {
    locales: {
      zh: localized("ai-zh"),
      en: localized("ai-en")
    }
  };
  const applied = applyHomepageContentDraft(
    current,
    draft,
    new Set([
      homepageContentSelectionKey("zh", "heroDescription"),
      homepageContentSelectionKey("en", "heroTitle")
    ])
  );
  assert.equal(applied.zh.heroTitle, "人工标题");
  assert.equal(applied.zh.heroDescription, "ai-zh-heroDescription");
  assert.equal(applied.en.heroTitle, "ai-en-heroTitle");

  const [
    navigation,
    page,
    form,
    storefront,
    action,
    oldRoute,
    settingsModule
  ] = await Promise.all([
    readFile("src/lib/admin/admin-navigation.ts", "utf8"),
    readFile("src/app/admin/content/home/page.tsx", "utf8"),
    readFile("src/components/admin/homepage-content-form.tsx", "utf8"),
    readFile("src/app/[locale]/page.tsx", "utf8"),
    readFile("src/lib/settings/homepage-content-settings-actions.ts", "utf8"),
    readFile("src/app/admin/settings/home/page.tsx", "utf8"),
    readFile("src/lib/settings/homepage-content-settings.ts", "utf8")
  ]);

  assert.ok(navigation.includes('{ href: "/admin/content/home", label: "首页" }'));
  assert.ok(navigation.indexOf("/admin/content/home") < navigation.indexOf("/admin/about"));
  assert.ok(page.includes('requireSuperAdmin("/admin/content/home")'));
  assert.ok(page.includes("HomepageContentForm"));
  assert.equal(page.includes("apiKeyPreview"), false);
  assert.equal(page.includes("baseUrl"), false);
  assert.equal(page.includes("glossary"), false);
  assert.ok(oldRoute.includes('redirect("/admin/seo/settings#homepage-seo")'));

  for (const label of ["中文", "English", "Español", "Français", "Русский", "العربية"]) {
    assert.ok(form.includes(label));
  }
  assert.ok(form.includes('dir={activeLocale === "ar" ? "rtl" : "ltr"}'));
  assert.ok(form.includes("useAdminUnsavedChanges"));
  assert.ok(form.includes("AdminToast"));
  assert.ok(form.includes("AI 草稿尚未保存"));
  assert.ok(form.includes("/admin/marketing/email-subscription"));
  assert.ok(form.includes("/admin/seo/settings#homepage-seo"));
  assert.equal(form.includes('name="href"'), false);

  assert.ok(action.includes("checkSuperAdminAccess"));
  assert.ok(action.includes("update_homepage_content_settings"));
  assert.ok(action.includes("buildHomepageContentStorageValue"));
  assert.ok(action.includes("homepageContentFieldLimits"));
  assert.equal(action.includes('upsertSystemSetting("seo.settings"'), false);
  assert.equal(action.includes("home_seo_settings"), false);
  assert.equal(action.includes("email_subscription_settings"), false);
  assert.ok(settingsModule.includes("current language") === false);

  assert.ok(storefront.includes("getHomepageContentSettings"));
  assert.ok(storefront.includes("resolveHomepageContentLocale"));
  assert.ok(storefront.includes("sections.featuredProductsEnabled && featuredProducts.length"));
  assert.ok(storefront.includes("sections.blogEnabled && homeBlogPosts.length"));
  assert.ok(storefront.includes("sections.servicesEnabled && serviceProducts.length"));
  assert.ok(storefront.includes("sections.contactCtaEnabled"));
  assert.ok(storefront.includes("emailSubscriptionSettings.enabled && emailSubscriptionSettings.showOnHome"));
  const order = [
    "heroEyebrow",
    "sections.featuredProductsEnabled",
    "sections.blogEnabled",
    "sections.servicesEnabled",
    "emailSubscriptionSettings.enabled",
    "sections.contactCtaEnabled"
  ].map((needle) => storefront.indexOf(needle));
  assert.ok(order.every((index) => index >= 0));
  assert.deepEqual(order, [...order].sort((a, b) => a - b), "homepage sections must keep their fixed order");
  assert.ok(storefront.includes('localePathFor("/products", locale)'));
  assert.ok(storefront.includes('localePathFor("/contact-us", locale)'));
  assert.ok(storefront.includes("buildBlogPublicPath(locale)"));
  assert.ok(storefront.includes('localePathFor(`/products/${product.slug}`, locale)'));
  assert.ok(storefront.includes("buildHomepageMetadata"));
  assert.ok(storefront.includes("<JsonLd"));

  console.log("Homepage content management tests passed.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
