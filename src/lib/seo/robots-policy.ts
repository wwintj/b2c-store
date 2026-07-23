import type { MetadataRoute } from "next";
import type { Locale } from "@/i18n/routing";
import {
  localizeProtectedPath,
  mandatoryPrivatePaths,
  normalizeSeoRuleList
} from "@/lib/seo/indexing-policy";
import type { SeoSettings } from "@/lib/seo/seo-settings";

export function buildRobotsFile(
  settings: SeoSettings,
  enabledLocales: Locale[]
): MetadataRoute.Robots {
  if (!settings.indexingEnabled) {
    return {
      rules: {
        userAgent: "*",
        disallow: "/"
      }
    };
  }

  const configuredDisallow = settings.robots.enabled ? settings.robots.disallowPaths : [];
  const disallow = normalizeSeoRuleList([
    ...configuredDisallow,
    ...mandatoryPrivatePaths,
    ...mandatoryPrivatePaths.flatMap((path) =>
      enabledLocales.map((locale) => localizeProtectedPath(path, locale))
    )
  ]);
  const allow = settings.robots.enabled
    ? normalizeSeoRuleList(settings.robots.allowPaths)
    : ["/"];

  return {
    rules: {
      userAgent: "*",
      allow: allow.length ? allow : ["/"],
      disallow
    },
    sitemap: settings.robots.includeSitemap && settings.sitemap.enabled
      ? `${settings.siteUrl}/sitemap.xml`
      : undefined
  };
}
