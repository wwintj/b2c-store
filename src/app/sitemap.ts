import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { absoluteUrl } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

function entry(
  path: string,
  options: {
    lastModified?: Date;
    changeFrequency?: MetadataRoute.Sitemap[number]["changeFrequency"];
    priority?: number;
  } = {}
): MetadataRoute.Sitemap[number] {
  return {
    url: absoluteUrl(path) || path,
    lastModified: options.lastModified || new Date(),
    changeFrequency: options.changeFrequency || "weekly",
    priority: options.priority ?? 0.7
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseEntries: MetadataRoute.Sitemap = [
    entry("/", { changeFrequency: "daily", priority: 1 }),
    entry("/products", { changeFrequency: "daily", priority: 0.9 }),
    entry("/blog", { changeFrequency: "weekly", priority: 0.8 }),
    entry("/about-us", { changeFrequency: "monthly", priority: 0.6 }),
    entry("/contact-us", { changeFrequency: "monthly", priority: 0.6 })
  ];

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
      ...products.map((product) =>
        entry(`/products/${product.slug}`, {
          lastModified: product.updatedAt,
          changeFrequency: "weekly",
          priority: 0.8
        })
      ),
      ...posts.map((post) =>
        entry(`/blog/${post.slug}`, {
          lastModified: post.updatedAt || post.publishedAt || undefined,
          changeFrequency: "monthly",
          priority: 0.7
        })
      )
    ];
  } catch {
    return baseEntries;
  }
}
