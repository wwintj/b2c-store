import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getPolicyPageForLocale, type PolicyPageKey } from "@/lib/content/policies";
import { buildPageMetadata } from "@/lib/seo/metadata";

function descriptionFor(content: string) {
  return content.replace(/[#*_`>-]/g, "").replace(/\s+/g, " ").trim().slice(0, 155);
}

export async function buildPolicyPageMetadata(key: PolicyPageKey, locale: Locale) {
  const page = await getPolicyPageForLocale(key, locale);

  if (!page) {
    notFound();
  }

  return buildPageMetadata({
    locale,
    path: `/${key}`,
    title: page.translation.seoTitle || page.translation.title,
    description: page.translation.metaDescription || descriptionFor(page.translation.content),
    image: page.translation.ogImageUrl,
    type: "article",
    noIndex: !page.hasExactLocaleTranslation
  });
}
