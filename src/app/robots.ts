import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/seo/metadata";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin/",
        "/account/",
        "/cart",
        "/checkout/",
        "/api/",
        "/login",
        "/register"
      ]
    },
    sitemap: `${getSiteUrl()}/sitemap.xml`
  };
}
