import "server-only";

import { Prisma } from "@prisma/client";
import { resolveDeletedProductIdentity } from "@/lib/admin/deleted-product-ui";
import {
  classifyProductFileGroups,
  collectProductFileGroups,
  type ProductFileAnalysis
} from "@/lib/admin/product-file-cleanup";
import { getLibraryMediaAssets } from "@/lib/admin/media-assets";
import { prisma } from "@/lib/prisma";
import { getSiteLanguageSettings } from "@/lib/settings/site-language-settings";

export type PermanentProductDeleteImpact = {
  translations: number;
  slugRedirects: number;
  variants: number;
  images: number;
  reviews: number;
  reviewEditRequests: number;
  cartItems: number;
  orderItems: number;
  localFiles: number;
  sharedMediaReferences: number;
};

export class PermanentProductDeleteError extends Error {
  constructor(public readonly code: "not_found" | "product_not_deleted") {
    super(code);
    this.name = "PermanentProductDeleteError";
  }
}

function libraryUrls(assets: Awaited<ReturnType<typeof getLibraryMediaAssets>>) {
  const urls = new Set<string>();
  for (const asset of assets) {
    urls.add(asset.url);
    for (const variant of Object.values(asset.imageOptimization?.variants ?? {})) {
      if (variant?.url) urls.add(variant.url);
    }
  }
  return urls;
}

async function jsonContainsUrl(table: "products" | "categories" | "system_settings", url: string, excludingProductId: string) {
  if (table === "products") {
    return prisma.$queryRaw<Array<{ matched: number }>>(Prisma.sql`
      SELECT 1 AS matched FROM products
      WHERE id <> ${excludingProductId}
        AND metadata IS NOT NULL
        AND JSON_SEARCH(metadata, 'one', ${url}) IS NOT NULL
      LIMIT 1
    `);
  }
  if (table === "categories") {
    return prisma.$queryRaw<Array<{ matched: number }>>(Prisma.sql`
      SELECT 1 AS matched FROM categories
      WHERE metadata IS NOT NULL
        AND JSON_SEARCH(metadata, 'one', ${url}) IS NOT NULL
      LIMIT 1
    `);
  }
  return prisma.$queryRaw<Array<{ matched: number }>>(Prisma.sql`
    SELECT 1 AS matched FROM system_settings
    WHERE \`key\` <> 'media_image_variants'
      AND JSON_SEARCH(\`value\`, 'one', ${url}) IS NOT NULL
    LIMIT 1
  `);
}

async function urlHasOtherReference(url: string, excludingProductId: string, protectedLibraryUrls: Set<string>) {
  if (protectedLibraryUrls.has(url)) return true;
  const [
    productImages,
    orderItems,
    users,
    blogPosts,
    blogTranslations,
    contentTranslations,
    productMetadata,
    categoryMetadata,
    systemSettings
  ] = await Promise.all([
    prisma.productImage.count({ where: { productId: { not: excludingProductId }, url } }),
    prisma.orderItem.count({ where: { imageUrl: url } }),
    prisma.user.count({ where: { image: url } }),
    prisma.blogPost.count({ where: { coverImageUrl: url } }),
    prisma.blogPostTranslation.count({ where: { OR: [{ ogImageUrl: url }, { content: { contains: url } }] } }),
    prisma.contentPageTranslation.count({ where: { OR: [{ ogImageUrl: url }, { content: { contains: url } }] } }),
    jsonContainsUrl("products", url, excludingProductId),
    jsonContainsUrl("categories", url, excludingProductId),
    jsonContainsUrl("system_settings", url, excludingProductId)
  ]);
  return Boolean(
    productImages || orderItems || users || blogPosts || blogTranslations || contentTranslations ||
    productMetadata.length || categoryMetadata.length || systemSettings.length
  );
}

export async function findReferencedProductFileUrls(urls: string[], excludingProductId: string) {
  if (!urls.length) return new Set<string>();
  const assets = await getLibraryMediaAssets();
  const protectedLibraryUrls = libraryUrls(assets);
  const entries = await Promise.all(urls.map(async (url) => [
    url,
    await urlHasOtherReference(url, excludingProductId, protectedLibraryUrls)
  ] as const));
  return new Set(entries.filter(([, referenced]) => referenced).map(([url]) => url));
}

const permanentDeleteProductInclude = {
  translations: true,
  images: { orderBy: [{ sortOrder: "asc" as const }, { createdAt: "asc" as const }] },
  _count: {
    select: {
      translations: true,
      slugRedirects: true,
      variants: true,
      images: true,
      reviews: true,
      reviewEditRequests: true,
      cartItems: true,
      orderItems: true
    }
  }
} satisfies Prisma.ProductInclude;

export async function getPermanentProductDeleteContext(productId: string) {
  const [product, languageSettings] = await Promise.all([
    prisma.product.findUnique({ where: { id: productId }, include: permanentDeleteProductInclude }),
    getSiteLanguageSettings()
  ]);
  if (!product) throw new PermanentProductDeleteError("not_found");
  if (!product.deletedAt) throw new PermanentProductDeleteError("product_not_deleted");

  const identity = resolveDeletedProductIdentity(product.translations, languageSettings.defaultLocale, product.slug);
  const fileAnalysis = collectProductFileGroups({ images: product.images, metadata: product.metadata });
  const referencedUrls = await findReferencedProductFileUrls(fileAnalysis.localCandidateUrls, product.id);
  const files = classifyProductFileGroups(fileAnalysis, referencedUrls);
  const impact: PermanentProductDeleteImpact = {
    translations: product._count.translations,
    slugRedirects: product._count.slugRedirects,
    variants: product._count.variants,
    images: product._count.images,
    reviews: product._count.reviews,
    reviewEditRequests: product._count.reviewEditRequests,
    cartItems: product._count.cartItems,
    orderItems: product._count.orderItems,
    localFiles: files.deletableUrls.length,
    sharedMediaReferences: fileAnalysis.sharedMediaReferences
  };

  return { product, identity, impact, fileAnalysis, files };
}

export async function refreshDeletableProductFiles(analysis: ProductFileAnalysis, productId: string) {
  const referencedUrls = await findReferencedProductFileUrls(analysis.localCandidateUrls, productId);
  return classifyProductFileGroups(analysis, referencedUrls);
}
