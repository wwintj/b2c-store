import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { buildPageMetadata } from "@/lib/seo/metadata";
import {
  getLegalPageContent,
  getLegalPageEntry,
  getLegalPageTitle,
  getLegalPagesSettings,
  legalPagePath,
  type LegalPageKey
} from "@/lib/settings/legal-pages-settings";

function descriptionFor(pageKey: LegalPageKey, content: string) {
  const fallback = pageKey === "privacyPolicy"
    ? "Learn how this website collects, uses, and protects information."
    : "Learn how this website uses necessary, analytics, and marketing cookies.";
  return content.replace(/[#*_`>-]/g, "").replace(/\s+/g, " ").trim().slice(0, 155) || fallback;
}

export async function buildLegalPageMetadata(pageKey: LegalPageKey, locale: Locale) {
  const settings = await getLegalPagesSettings();
  const entry = getLegalPageEntry(settings, pageKey);

  if (!settings.enabled || !entry.enabled) {
    notFound();
  }

  const title = getLegalPageTitle(settings, pageKey, locale);
  const content = getLegalPageContent(settings, pageKey, locale);

  return buildPageMetadata({
    locale,
    path: legalPagePath(pageKey),
    title,
    description: descriptionFor(pageKey, content)
  });
}
