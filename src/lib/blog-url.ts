import "server-only";

import { routing, type Locale } from "@/i18n/routing";
import { buildLocalizedPath } from "@/lib/seo/alternate-languages";
import { absoluteUrl } from "@/lib/seo/metadata";

type BlogUrlTranslation = {
  locale: string;
  title: string;
  slug: string;
  content: string;
};

export function collectPublishedBlogPostUrlsForIndexNow(translations: BlogUrlTranslation[], siteUrl: string) {
  const skippedLanguages: string[] = [];
  const urls = routing.locales.flatMap((locale) => {
    const translation = translations.find((item) => item.locale === locale);
    if (!translation?.title.trim() || !translation.content.trim() || !translation.slug.trim()) {
      skippedLanguages.push(locale);
      return [];
    }

    const url = absoluteUrl(buildLocalizedPath(`/blog/${translation.slug}`, locale as Locale), siteUrl);
    return url ? [url] : [];
  });

  return {
    urls: Array.from(new Set(urls)),
    skippedLanguages
  };
}
