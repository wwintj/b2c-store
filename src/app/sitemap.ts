import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { absoluteUrl } from "@/lib/seo/metadata";
import { getSeoSettings } from "@/lib/seo/seo-settings";

export const dynamic = "force-dynamic";

function entry(
  path: string,
  siteUrl: string,
  options: {
    lastModified?: Date;
    changeFrequency?: MetadataRoute.Sitemap[number]["changeFrequency"];
    priority?: number;
  } = {}
): MetadataRoute.Sitemap[number] {
  return {
    url: absoluteUrl(path, siteUrl) || path,
    lastModified: options.lastModified || new Date(),
    changeFrequency: options.changeFrequency || "weekly",
    priority: options.priority ?? 0.7
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const settings = await getSeoSettings();
  const siteUrl = settings.siteUrl;
  const baseEntries: MetadataRoute.Sitemap = [];
  if (!settings.sitemap.enabled) {
    return [entry("/", siteUrl, { changeFrequency: "daily", priority: 1 })];
  }
  if (settings.sitemap.includeHome) baseEntries.push(entry("/", siteUrl, { changeFrequency: "daily", priority: 1 }));
  if (settings.sitemap.includeProducts) baseEntries.push(entry("/products", siteUrl, { changeFrequency: "daily", priority: 0.9 }));
  if (settings.sitemap.includeBlog) baseEntries.push(entry("/blog", siteUrl, { changeFrequency: "weekly", priority: 0.8 }));
  if (settings.sitemap.includeAbout) baseEntries.push(entry("/about-us", siteUrl, { changeFrequency: "monthly", priority: 0.6 }));
  if (settings.sitemap.includeContact) baseEntries.push(entry("/contact-us", siteUrl, { changeFrequency: "monthly", priority: 0.6 }));

  try {
    const [products, posts] = await Promise.all([
      prisma.product.findMany({
        where: {
          status: "ACTIVE"
        },
        select: {
          slug: true,
          updatedAt: true
        },
        orderBy: {
          updatedAt: "desc"
        }
      }),
      prisma.blogPost.findMany({
        where: {
          status: "published",
          publishedAt: {
            not: null
          }
        },
        select: {
          slug: true,
          updatedAt: true,
          publishedAt: true
        },
        orderBy: [{ publishedAt: "desc" }, { updatedAt: "desc" }]
      })
    ]);

    return [
      ...baseEntries,
      ...(settings.sitemap.includeProductDetails ? products.map((product) =>
        entry(`/products/${product.slug}`, siteUrl, {
          lastModified: product.updatedAt,
          changeFrequency: "weekly",
          priority: 0.8
        })
      ) : []),
      ...(settings.sitemap.includeBlogPosts ? posts.map((post) =>
        entry(`/blog/${post.slug}`, siteUrl, {
          lastModified: post.updatedAt || post.publishedAt || undefined,
          changeFrequency: "monthly",
          priority: 0.7
        })
      ) : [])
    ];
  } catch {
    return baseEntries;
  }
}
