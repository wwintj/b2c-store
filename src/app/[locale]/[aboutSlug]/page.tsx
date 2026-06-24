import { notFound } from "next/navigation";
import { AboutUsContent } from "@/components/storefront/page-content";
import { isLocale, type Locale } from "@/i18n/routing";
import { buildAboutPageMetadata } from "@/lib/settings/about-page-metadata";
import { getAboutPageSettings, getAboutSlug } from "@/lib/settings/about-settings";

async function validateAboutSlug(locale: Locale, slug: string) {
  const settings = await getAboutPageSettings();
  if (!settings || slug === "about-us" || getAboutSlug(settings, locale) !== slug) notFound();
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; aboutSlug: string }> }) {
  const { locale, aboutSlug } = await params;
  if (!isLocale(locale)) notFound();
  await validateAboutSlug(locale, aboutSlug);
  return buildAboutPageMetadata(locale);
}

export default async function LocalizedCustomAboutPage({ params }: { params: Promise<{ locale: string; aboutSlug: string }> }) {
  const { locale, aboutSlug } = await params;
  if (!isLocale(locale)) notFound();
  await validateAboutSlug(locale, aboutSlug);
  return <AboutUsContent locale={locale} />;
}
