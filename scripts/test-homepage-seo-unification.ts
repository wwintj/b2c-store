import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { adminNav } from "../src/lib/admin/admin-navigation";
import { buildMetadataAlternates } from "../src/lib/seo/alternate-languages";
import {
  defaultSeoSettings,
  mergeHomepageSeoSettings,
  normalizeSeoSettings,
  resolveHomepageSeo,
  type HomepageSeoLocaleSettings
} from "../src/lib/seo/seo-settings";
import { defaultSiteLanguageSettings } from "../src/lib/settings/site-language-settings";
import type { Locale } from "../src/i18n/routing";

const locales = ["zh", "en", "es", "fr", "ru", "ar"] as const;

function emptyLocale(overrides: Partial<HomepageSeoLocaleSettings> = {}): HomepageSeoLocaleSettings {
  return {
    title: "",
    focusKeyword: "",
    metaDescription: "",
    ogTitle: "",
    ogDescription: "",
    ogImageUrl: "",
    ...overrides
  };
}

function localizedSettings(values: Partial<Record<Locale, Partial<HomepageSeoLocaleSettings>>>) {
  return Object.fromEntries(
    locales.map((locale) => [locale, emptyLocale(values[locale])])
  ) as Record<Locale, HomepageSeoLocaleSettings>;
}

async function run() {
  const [
    settingsPage,
    oldRoute,
    form,
    actions,
    legacyActions,
    localizedHomePage,
    rootHomePage,
    homepageMetadata,
    siteSettings,
    seoChecker
  ] = await Promise.all([
    readFile("src/app/admin/seo/settings/page.tsx", "utf8"),
    readFile("src/app/admin/settings/home/page.tsx", "utf8"),
    readFile("src/components/admin/seo-settings-sections.tsx", "utf8"),
    readFile("src/lib/seo/seo-settings-actions.ts", "utf8"),
    readFile("src/lib/settings/site-settings-actions.ts", "utf8"),
    readFile("src/app/[locale]/page.tsx", "utf8"),
    readFile("src/app/page.tsx", "utf8"),
    readFile("src/lib/seo/homepage-seo.ts", "utf8"),
    readFile("src/lib/settings/site-settings.ts", "utf8"),
    readFile("src/lib/admin/seo-checker.ts", "utf8")
  ]);

  const contentItems = adminNav.find((section) => section.id === "content")?.items ?? [];
  assert.equal(contentItems.some((item) => item.href === "/admin/settings/home"), false);
  assert.equal(contentItems.some((item) => item.label === "首页内容"), false);
  for (const href of ["/admin/about", "/admin/content/contact-us", "/admin/faqs", "/admin/content/legal"]) {
    assert.equal(contentItems.some((item) => item.href === href), true, `${href} must remain in page management`);
  }

  assert(oldRoute.includes('redirect("/admin/seo/settings#homepage-seo")'));
  assert(settingsPage.includes("HomepageSeoSettingsForm"));
  assert(settingsPage.indexOf("<SeoCoreSettingsForm") < settingsPage.indexOf("<HomepageSeoSettingsForm"));
  assert(settingsPage.indexOf("<HomepageSeoSettingsForm") < settingsPage.indexOf("<ProductStructuredDataSettingsForm"));
  assert(settingsPage.includes('requireSuperAdmin("/admin/seo/settings")'));
  assert(form.includes('id="homepage-seo"'));
  assert(form.includes("AdminToast"));
  assert(form.includes("HeaderBrandingMediaPicker"));
  assert(form.includes("从媒体库选择首页 OG 图片"));
  for (const label of ["中文", "English", "Español", "Français", "Русский", "العربية"]) {
    assert(form.includes(label), `homepage SEO tabs must include ${label}`);
  }
  for (const field of ["SEO 标题", "Focus Keyword", "Meta Description", "OG 标题", "OG 描述", "OG 图片 URL"]) {
    assert(form.includes(field), `homepage SEO form must include ${field}`);
  }
  assert.equal(form.includes("homeSeoPermalink"), false);
  assert.equal(form.includes("首页 Permalink"), false);

  assert(actions.includes('requireSuperAdmin("/admin/seo/settings#homepage-seo")'));
  assert(actions.includes('action: "update_homepage_seo_settings"'));
  assert(actions.includes('entityType: "seo_settings"'));
  assert(actions.includes("mergeHomepageSeoSettings(current, locales)"));
  assert(actions.includes("changedLocales"));
  assert(actions.includes("changedFields"));
  assert.equal(actions.includes('upsertSystemSetting("home_seo_settings"'), false);
  assert.equal(legacyActions.includes('upsertSystemSetting("home_seo_settings"'), false);
  assert.equal(legacyActions.includes('key: "home_seo_settings"'), false);
  assert.equal(legacyActions.includes("updateHomeSettings"), false);

  const normalized = normalizeSeoSettings({
    enabled: true,
    siteUrl: "https://example.com",
    defaultTitle: "Default title",
    defaultDescription: "Default description",
    home: {
      locales: {
        en: {
          title: "English title",
          focusKeyword: "english keyword",
          metaDescription: "English description",
          ogTitle: "English OG",
          ogDescription: "English OG description",
          ogImageUrl: "/english-og.jpg"
        },
        es: {
          title: "Título español",
          metaDescription: "Descripción española",
          ogTitle: "OG español",
          ogDescription: "Descripción OG española",
          ogImageUrl: "/es-og.jpg"
        }
      }
    }
  });
  assert.deepEqual(Object.keys(normalized.home.locales), [...locales]);

  const spanish = resolveHomepageSeo(normalized, {
    title: "Legacy title",
    description: "Legacy description",
    focusKeyword: "legacy keyword"
  }, "es");
  assert.equal(spanish.title, "Título español");
  assert.equal(spanish.metaDescription, "Descripción española");
  assert.equal(spanish.focusKeyword, "english keyword");
  assert.equal(spanish.ogTitle, "OG español");
  assert.equal(spanish.ogDescription, "Descripción OG española");
  assert.equal(spanish.ogImageUrl, "/es-og.jpg");

  const french = resolveHomepageSeo(normalized, {
    title: "Legacy title",
    description: "Legacy description",
    focusKeyword: "legacy keyword"
  }, "fr");
  assert.equal(french.title, "English title");
  assert.equal(french.metaDescription, "English description");
  assert.equal(french.ogTitle, "English OG");
  assert.equal(french.ogDescription, "English OG description");
  assert.equal(french.ogImageUrl, "/english-og.jpg");

  const legacyOnly = normalizeSeoSettings({
    ...defaultSeoSettings,
    defaultTitle: "Default title",
    defaultDescription: "Default description",
    defaultOgImage: "/default-og.jpg",
    home: { locales: localizedSettings({}) }
  });
  const legacyResolved = resolveHomepageSeo(legacyOnly, {
    title: "Legacy title",
    description: "Legacy description",
    focusKeyword: "Legacy keyword"
  }, "ru");
  assert.equal(legacyResolved.title, "Legacy title");
  assert.equal(legacyResolved.metaDescription, "Legacy description");
  assert.equal(legacyResolved.focusKeyword, "Legacy keyword");
  assert.equal(legacyResolved.ogImageUrl, "/default-og.jpg");

  const defaultsResolved = resolveHomepageSeo(legacyOnly, undefined, "ar");
  assert.equal(defaultsResolved.title, "Default title");
  assert.equal(defaultsResolved.metaDescription, "Default description");

  const replacementLocales = localizedSettings({ zh: { title: "新首页标题" } });
  const merged = mergeHomepageSeoSettings(normalized, replacementLocales);
  assert.equal(merged.home.locales.zh.title, "新首页标题");
  assert.equal(merged.sitemap, normalized.sitemap);
  assert.equal(merged.robots, normalized.robots);
  assert.equal(merged.noindex, normalized.noindex);
  assert.equal(merged.defaultTitle, normalized.defaultTitle);
  assert.equal(merged.siteUrl, normalized.siteUrl);
  assert.equal(merged.enabled, normalized.enabled);

  const spanishAlternates = buildMetadataAlternates(
    "/",
    "es",
    "https://example.com",
    undefined,
    defaultSiteLanguageSettings
  );
  assert.equal(spanishAlternates.canonical, "https://example.com/es");
  assert.equal(spanishAlternates.languages?.es, "https://example.com/es");
  assert(spanishAlternates.languages?.["x-default"]);

  assert(localizedHomePage.includes("buildHomepageMetadata(locale as Locale)"));
  assert(rootHomePage.includes('buildHomepageMetadata("zh")'));
  assert(homepageMetadata.includes("resolveHomepageSeo"));
  assert(homepageMetadata.includes("resolveSeoSiteDefaults"));
  assert(homepageMetadata.includes("buildPageMetadata"));
  assert(homepageMetadata.includes("openGraphTitle: homepage.ogTitle"));
  assert(homepageMetadata.includes("openGraphDescription: homepage.ogDescription"));
  assert(homepageMetadata.includes("image: homepage.ogImageUrl"));
  assert(homepageMetadata.includes("siteDefaults"));
  assert(seoChecker.includes("languageSettings.enabledLocales"));
  assert(seoChecker.includes("resolveHomepageSeo"));
  assert(seoChecker.includes("homepage-title:${locale}"));
  assert(seoChecker.includes("homepage-description:${locale}"));
  assert(seoChecker.includes("homepage-og-image:${locale}"));
  assert(seoChecker.includes("canonical-home:${locale}"));
  assert(siteSettings.includes('"home_content_settings"'));
  assert(siteSettings.includes("homeContentSettings"));

  console.log("Homepage SEO unification tests passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
