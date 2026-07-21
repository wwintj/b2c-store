import { stat } from "fs/promises";
import path from "path";
import { unstable_noStore as noStore } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getLibraryMediaAssets } from "@/lib/admin/media-assets";
import {
  buildMediaProductOptions,
  createMediaLibraryView,
  getMediaCanonicalKey,
  mergeMediaItems,
  parseMediaLibraryFilters,
  type MediaOptimizationFilter,
  type MediaSourceFilter
} from "@/lib/admin/media-library-ui";

export { getMediaCanonicalKey, mergeMediaItems } from "@/lib/admin/media-library-ui";
import { readImageOptimization, type ImageOptimization } from "@/lib/media-image-variants";
import { normalizeMediaLocalizedSeo, type MediaLocalizedSeo } from "@/lib/media-localized-seo";

export type MediaKind = "image" | "video" | "attachment";

export type MediaReference = {
  type: "independent" | "product";
  label: string;
  productId?: string;
};

export type MediaItem = {
  id: string;
  kind: MediaKind;
  url: string;
  publicUrl: string;
  fileName: string;
  originalFileName: string;
  displayName: string;
  recommendedFileName: string;
  alt: string;
  title: string;
  caption: string;
  description: string;
  localizedSeo: MediaLocalizedSeo;
  libraryMediaId: string;
  contentType: string;
  size: number | null;
  productId: string;
  productTitle: string;
  source: "productImage" | "productMetadata" | "library";
  createdAt: Date;
  imageOptimization: ImageOptimization | null;
  canonicalKey: string;
  references: MediaReference[];
  reliableReferences: MediaReference[];
  sourceFlags: { independentMedia: boolean; productImage: boolean; productMetadata: boolean };
};

export type MediaSort =
  | "latest"
  | "oldest"
  | "size_desc"
  | "size_asc";

export type MediaProductOption = {
  productId: string;
  productTitle: string;
  count: number;
};

type MediaMetadata = {
  id?: string;
  kind?: MediaKind;
  url?: string;
  fileName?: string;
  originalFileName?: string;
  storedFileName?: string;
  mimeType?: string;
  displayName?: string;
  recommendedFileName?: string;
  alt?: string;
  title?: string;
  caption?: string;
  description?: string;
  localizedSeo?: MediaLocalizedSeo;
  libraryMediaId?: string;
  contentType?: string;
  size?: number;
};

function readProductTitle(product: {
  slug: string;
  translations: Array<{ locale: string; name: string }>;
}) {
  return (
    product.translations.find((item) => item.locale === "en")?.name ??
    product.translations[0]?.name ??
    product.slug
  );
}

function readMetadata(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function fileNameFromUrl(url: string) {
  return decodeURIComponent(url.split("/").pop() ?? url);
}

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function getUploadBaseDir() {
  return process.env.UPLOAD_BASE_DIR || "/var/lib/b2c-store";
}

function getPublicUploadPath(url: string) {
  if (!url.startsWith("/uploads/products/") && !url.startsWith("/uploads/media/")) {
    return null;
  }

  const uploadBaseDir = path.resolve(getUploadBaseDir());
  const publicRoot = url.startsWith("/uploads/media/") ? "media" : "products";
  const rootDir = path.resolve(uploadBaseDir, "uploads", publicRoot);
  const targetPath = path.resolve(rootDir, url.replace(new RegExp(`^/uploads/${publicRoot}/`), ""));
  const relativePath = path.relative(rootDir, targetPath);

  return relativePath && !relativePath.startsWith("..") && !path.isAbsolute(relativePath)
      ? targetPath
    : null;
}

async function readFileSize(url: string, fallbackSize?: number) {
  if (typeof fallbackSize === "number" && Number.isFinite(fallbackSize) && fallbackSize >= 0) {
    return fallbackSize;
  }

  const targetPath = getPublicUploadPath(url);
  if (!targetPath) {
    return null;
  }

  try {
    const fileStat = await stat(targetPath);
    return fileStat.size;
  } catch {
    return null;
  }
}

export async function getMediaLibraryData({
  kind,
  query,
  productId,
  source,
  optimization,
  sort,
  page
}: {
  kind?: string;
  query?: string;
  productId?: string;
  source?: MediaSourceFilter | string;
  optimization?: MediaOptimizationFilter | string;
  sort?: string;
  page?: string | number;
} = {}) {
  noStore();

  const [images, products, libraryAssets] = await Promise.all([
    prisma.productImage.findMany({
      include: {
        product: {
          include: {
            translations: true
          }
        }
      },
      orderBy: {
        createdAt: "desc"
      }
    }),
    prisma.product.findMany({
      where: {
        deletedAt: null
      },
      include: {
        translations: true
      },
      orderBy: {
        createdAt: "desc"
      }
    }),
    getLibraryMediaAssets()
  ]);
  const imageItems = await Promise.all(
    images.map(async (image) => {
      const metadata = readMetadata(image.metadata);
      const fileName = readString(metadata.originalFileName) || readString(metadata.fileName) || fileNameFromUrl(image.url);
      const displayName = readString(metadata.displayName) || fileName;
      const reliableReferences = [{ type: "product" as const, label: readProductTitle(image.product), productId: image.productId }];

      return {
        id: image.id,
        kind: "image" as const,
        url: image.url,
        publicUrl: image.url,
        fileName,
        originalFileName: readString(metadata.originalFileName) || fileName,
        displayName,
        recommendedFileName: readString(metadata.recommendedFileName),
        alt: image.alt ?? readString(metadata.alt),
        title: readString(metadata.title),
        caption: readString(metadata.caption),
        description: readString(metadata.description),
        localizedSeo: normalizeMediaLocalizedSeo(metadata.localizedSeo),
        libraryMediaId: readString(metadata.libraryMediaId),
        contentType: readString(metadata.mimeType) || "image",
        size: await readFileSize(image.url, Number(metadata.size)),
        productId: image.productId,
        productTitle: readProductTitle(image.product),
        source: "productImage" as const,
        createdAt: image.createdAt,
        imageOptimization: readImageOptimization(metadata),
        canonicalKey: getMediaCanonicalKey(image.url),
        references: reliableReferences,
        reliableReferences,
        sourceFlags: { independentMedia: false, productImage: true, productMetadata: false }
      } satisfies MediaItem;
    })
  );
  const metadataItems = await Promise.all(
    products.flatMap((product) => {
      const metadata = readMetadata(product.metadata);
      const media = Array.isArray(metadata.media) ? (metadata.media as MediaMetadata[]) : [];

      return media
        .filter((item) => item.id && item.url && item.kind)
        .map(async (item) => {
          const fileName = item.originalFileName || item.fileName || fileNameFromUrl(item.url || "");
          const displayName = readString(item.displayName) || fileName;
          const reliableReferences = [{ type: "product" as const, label: readProductTitle(product), productId: product.id }];

          return {
            id: item.id || "",
            kind: item.kind as MediaKind,
            url: item.url || "",
            publicUrl: item.url || "",
            fileName,
            originalFileName: item.originalFileName || fileName,
            displayName,
            recommendedFileName: readString(item.recommendedFileName),
            alt: readString(item.alt),
            title: readString(item.title),
            caption: readString(item.caption),
            description: readString(item.description),
            localizedSeo: normalizeMediaLocalizedSeo(item.localizedSeo),
            libraryMediaId: readString(item.libraryMediaId),
            contentType: item.mimeType || item.contentType || "",
            size: await readFileSize(item.url || "", item.size),
            productId: product.id,
            productTitle: readProductTitle(product),
            source: "productMetadata" as const,
            createdAt: product.createdAt,
            imageOptimization: null,
            canonicalKey: getMediaCanonicalKey(item.url || ""),
            references: reliableReferences,
            reliableReferences,
            sourceFlags: { independentMedia: false, productImage: false, productMetadata: true }
          } satisfies MediaItem;
        });
    })
  );
  const libraryItems = libraryAssets.map((asset) => ({
    id: asset.id,
    kind: asset.kind,
    url: asset.url,
    publicUrl: asset.url,
    fileName: asset.fileName,
    originalFileName: asset.originalFileName || asset.fileName,
    displayName: asset.displayName,
    recommendedFileName: asset.recommendedFileName,
    alt: asset.alt,
    title: asset.title,
    caption: asset.caption,
    description: asset.description,
    localizedSeo: asset.localizedSeo,
    libraryMediaId: asset.id,
    contentType: asset.mimeType,
    size: asset.size,
    productId: "",
    productTitle: "独立媒体",
    source: "library" as const,
    createdAt: new Date(asset.createdAt),
    imageOptimization: asset.imageOptimization,
    canonicalKey: getMediaCanonicalKey(asset.url),
    references: [{ type: "independent" as const, label: "独立媒体" }],
    reliableReferences: [{ type: "independent" as const, label: "独立媒体" }],
    sourceFlags: { independentMedia: true, productImage: false, productMetadata: false }
  } satisfies MediaItem));
  const aggregatedItems = mergeMediaItems([...libraryItems, ...imageItems, ...metadataItems]);
  const productOptions = buildMediaProductOptions(aggregatedItems);
  const selectedFilters = parseMediaLibraryFilters(
    { kind, query, productId, source, optimization, sort, page },
    new Set(productOptions.map((option) => option.productId))
  );
  const view = createMediaLibraryView(aggregatedItems, selectedFilters);

  return {
    ...view,
    productOptions,
    selectedFilters,
    selectedSort: selectedFilters.sort
  };
}

export async function getMediaLibrary({
  kind,
  query,
  productId,
  sort
}: {
  kind?: string;
  query?: string;
  productId?: string;
  sort?: string;
} = {}) {
  const result = await getMediaLibraryData({ kind, query, productId, sort });
  return result.items;
}

export async function getMediaItem(kind: MediaKind, id: string) {
  const items = await getMediaLibrary({ kind });
  return items.find((item) => item.id === id && item.kind === kind) ?? null;
}
