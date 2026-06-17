import type { MetadataRoute } from "next";
import { getSeoSettings } from "@/lib/seo/seo-settings";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const settings = await getSeoSettings();

  if (!settings.indexingEnabled) {
    return {
      rules: {
        userAgent: "*",
        disallow: "/"
      },
      sitemap: settings.robots.includeSitemap ? `${settings.siteUrl}/sitemap.xml` : undefined
    };
  }

  return {
    rules: {
      userAgent: "*",
      allow: settings.robots.enabled ? settings.robots.allowPaths : ["/"],
      disallow: settings.robots.enabled ? settings.robots.disallowPaths : ["/admin/", "/account/", "/cart", "/checkout/", "/api/", "/login", "/register"]
    },
    sitemap: settings.robots.includeSitemap ? `${settings.siteUrl}/sitemap.xml` : undefined
  };
}
