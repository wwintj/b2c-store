import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { buildPageMetadata, resolveSeoSiteDefaults } from "@/lib/seo/metadata";
import { getSeoSettings, resolveHomepageSeo } from "@/lib/seo/seo-settings";
import { getSiteSettings } from "@/lib/settings/site-settings";

export async function buildHomepageMetadata(locale: Locale): Promise<Metadata> {
  const [seoSettings, siteSettings] = await Promise.all([
    getSeoSettings(),
    getSiteSettings()
  ]);
  const homepage = resolveHomepageSeo(
    seoSettings,
    siteSettings.homeSeoSettings,
    locale
  );
  const siteDefaults = resolveSeoSiteDefaults(siteSettings, seoSettings);

  return buildPageMetadata({
    locale,
    path: "/",
    title: homepage.title,
    description: homepage.metaDescription,
    keywords: homepage.focusKeyword ? [homepage.focusKeyword] : undefined,
    image: homepage.ogImageUrl,
    openGraphTitle: homepage.ogTitle,
    openGraphDescription: homepage.ogDescription,
    includeTwitterUrl: true,
    siteDefaults
  });
}
