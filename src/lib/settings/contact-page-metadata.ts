import type { Locale } from "@/i18n/routing";
import { buildNoIndexMetadata, buildPageMetadata } from "@/lib/seo/metadata";
import { getContactSettings, getLocalizedContactPageSettings } from "@/lib/settings/contact-settings";

export async function buildContactPageMetadata(locale: Locale) {
  const settings = await getContactSettings();
  if (!settings.page.enabled) return buildNoIndexMetadata("Contact Us");
  const copy = getLocalizedContactPageSettings(settings, locale);
  return buildPageMetadata({
    locale,
    path: "/contact-us",
    title: copy.seoTitle || copy.title,
    description: copy.metaDescription || copy.body,
    keywords: copy.focusKeyword ? [copy.focusKeyword] : undefined,
    image: copy.ogImageUrl,
    openGraphTitle: copy.ogTitle || copy.seoTitle || copy.title,
    openGraphDescription: copy.ogDescription || copy.metaDescription || copy.body
  });
}
