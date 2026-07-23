import type { Locale } from "@/i18n/routing";
import { faqPageCopy } from "@/components/storefront/faq-content";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { getSeoSettings, resolveFaqSeo } from "@/lib/seo/seo-settings";

export async function buildFaqPageMetadata(locale: Locale) {
  const settings = await getSeoSettings();
  const copy = faqPageCopy[locale] ?? faqPageCopy.en;
  const resolved = resolveFaqSeo(settings, locale, {
    title: copy.title,
    description: copy.description
  });
  return buildPageMetadata({
    locale,
    path: "/faq",
    title: resolved.title,
    description: resolved.metaDescription,
    image: resolved.ogImageUrl,
    openGraphTitle: resolved.ogTitle,
    openGraphDescription: resolved.ogDescription
  });
}
